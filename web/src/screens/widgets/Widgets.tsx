import { METRICS, type Metric } from "@spidrun/core";
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from "solid-js";

import type { Account } from "../../account/account";
import { comeIn, EASE_OUT, isCalm } from "../../lib/motion";
import { theme } from "../../lib/settings";
import { isDark } from "../../lib/theme";
import { exampleFeed, type Feed } from "../../outside/feed";
import { feedNow } from "../../outside/keep";
import { outside, WIDGETS, type WidgetKind, type WidgetSize } from "../../outside/plugin";
import { Button } from "../../ui/Button";
import { Segments } from "../../ui/Segments";
import { Sheet } from "../../ui/Sheet";
import scroll from "../home/Page.module.scss";
import { PageHead } from "../profile/PageHead";
import { METRIC_NAMES, RANGE_NAMES, RANGE_SHORT } from "../stats/words";
import styles from "./Widgets.module.scss";

const ABOUT: Record<WidgetKind, readonly [name: string, about: string]> = {
    streak: ["Streak", "Your streak, and whether today is done."],
    calendar: ["Calendar", "This month's streak days."],
    progress: ["Progress", "One number over time. You choose which."],
    level: ["Level", "Your gem, and how far the next one is."],
    goal: ["Goal", "Your best run on its way to your goal."],
};
const ORDER = Object.keys(ABOUT) as WidgetKind[];
const SIZE_NAMES: Record<WidgetSize, string> = { wide: "Wide", square: "Square", small: "Small" };

/** In dp, as an ordinary phone shows them. */
const WIDE_TALL: Record<WidgetKind, number> = {
    streak: 160,
    calendar: 252,
    progress: 160,
    level: 72,
    goal: 72,
};
const sizeOf = (kind: WidgetKind, size: WidgetSize): readonly [width: number, height: number] =>
    size === "wide" ? [344, WIDE_TALL[kind]] : size === "square" ? [166, 160] : [166, 72];

const DAYS = [7, 30, 90, 365] as const;

/** Whether the player has nothing yet that this one could show. */
function isEmpty(kind: WidgetKind, { overview }: { overview: ReturnType<Account["overview"]> }): boolean {
    switch (kind) {
        case "streak":
        case "calendar":
            return overview.longest === 0;
        case "goal":
        case "progress":
            return overview.best.ranked === 0;
        // Everyone has a level.
        case "level":
            return false;
    }
}

/** Each widget as it will look, and Android's own window to place it. */
export function Widgets(props: { account: Account; onBack: () => void }) {
    let page!: HTMLDivElement;
    const [isHelpOpen, setHelpOpen] = createSignal(false);
    const mine = createMemo(() => feedNow(props.account));
    const example = createMemo(() => exampleFeed(theme(), props.account.overview().today.day, Date.now()));

    onMount(() => {
        for (const [i, part] of [...page.children].entries()) {
            comeIn(part, 40 + 40 * i, "translateY(14px)", 260);
        }
    });

    return (
        <main class={styles.widgets}>
            <PageHead title="Widgets" onBack={props.onBack} />
            <div ref={page} class={scroll.page}>
                <For each={ORDER}>
                    {(kind) => {
                        const isExample = () => isEmpty(kind, { overview: props.account.overview() });

                        return (
                            <Card
                                kind={kind}
                                isExample={isExample()}
                                feed={isExample() ? example() : mine()}
                                onRefused={() => setHelpOpen(true)}
                            />
                        );
                    }}
                </For>
            </div>
            <Sheet
                open={isHelpOpen()}
                title="Add it from your home screen"
                onClose={() => setHelpOpen(false)}
            >
                <p>
                    Your home screen doesn't let apps add widgets. Hold an empty spot on it, choose Widgets
                    and look for Spidrun.
                </p>
                <Button kind="main" onClick={() => setHelpOpen(false)}>
                    OK
                </Button>
            </Sheet>
        </main>
    );
}

interface CardProps {
    kind: WidgetKind;
    /** Shown with made-up numbers. */
    isExample: boolean;
    feed: Feed;
    onRefused: () => void;
}

function Card(props: CardProps) {
    let show!: HTMLDivElement;
    let shown: { picture?: string; size?: WidgetSize } = {};
    const sizes: readonly WidgetSize[] = WIDGETS[props.kind];
    const [size, setSize] = createSignal<WidgetSize>(sizes[0] ?? "square");
    const [metric, setMetric] = createSignal<Metric>("distance");
    const [days, setDays] = createSignal<(typeof DAYS)[number]>(30);
    const [name, about] = ABOUT[props.kind];
    const asked = () => {
        const [width, height] = sizeOf(props.kind, size());

        return { kind: props.kind, size: size(), choice: `${metric()}:${days()}`, width, height };
    };
    const tallest = Math.max(...sizes.map((one) => sizeOf(props.kind, one)[1]));

    /** The new one comes over the old one, which is only taken away under it. */
    const swap = async (next: HTMLImageElement, isResized: boolean): Promise<void> => {
        const old = [...show.children];
        show.append(next);

        if (!isCalm()) {
            const timing = { duration: 200, easing: EASE_OUT, fill: "both" } as const;

            if (isResized) {
                for (const one of old) {
                    one.animate({ opacity: 0, transform: "scale(0.94)" }, timing);
                }
            }

            await next.animate(
                { opacity: [0, 1], transform: [isResized ? "scale(0.94)" : "none", "none"] },
                timing,
            ).finished;
        }

        for (const one of old) {
            one.remove();
        }
    };

    // The app draws it with the same code as the home screen, so the two can't differ.
    createEffect(
        on([asked, () => props.feed], ([widget, feed]) => {
            let isOld = false;
            onCleanup(() => {
                isOld = true;
            });

            const draw = async (): Promise<void> => {
                const drawn = await outside()?.drawWidget({
                    ...widget,
                    feed: JSON.stringify(feed),
                    dark: isDark(theme()),
                });

                if (isOld || !drawn || drawn.picture === shown.picture) {
                    return;
                }

                const next = new Image();
                next.alt = "";
                next.src = `data:image/png;base64,${drawn.picture}`;
                next.style.setProperty("--wide", String(widget.width));
                next.style.setProperty("--tall", String(widget.height));
                await next.decode();

                if (!isOld) {
                    const isResized = shown.size !== widget.size;
                    shown = { picture: drawn.picture, size: widget.size };
                    await swap(next, isResized);
                }
            };

            draw().catch((error: unknown) => console.warn("could not draw a widget", error));
        }),
    );

    const add = async (): Promise<void> => {
        const answer = await outside()?.addWidget(asked());

        if (answer && !answer.asked) {
            props.onRefused();
        }
    };

    return (
        <section class={styles.card}>
            <header>
                <h2>{name}</h2>
                <Show when={props.isExample}>
                    <em>Example</em>
                </Show>
                <Show when={props.kind === "progress"}>
                    <Segments
                        bare
                        kind="plain"
                        title="How far back"
                        options={DAYS}
                        name={(id) => RANGE_SHORT[id]}
                        says={(id) => RANGE_NAMES[id]}
                        picked={days()}
                        onPick={setDays}
                    />
                </Show>
            </header>
            <p>{about}</p>
            <div ref={show} class={styles.show} style={{ "--tallest": tallest }} />
            <Show when={props.kind === "progress"}>
                <div class={styles.what}>
                    <Segments
                        bare
                        title="What to show"
                        options={METRICS}
                        name={(id) => METRIC_NAMES[id]}
                        picked={metric()}
                        onPick={setMetric}
                    />
                </div>
            </Show>
            <div class={styles.act}>
                <Segments
                    bare
                    title={`Size of ${name}`}
                    options={sizes}
                    name={(id) => SIZE_NAMES[id]}
                    picked={size()}
                    onPick={setSize}
                />
                <Button kind="main" onClick={() => void add()}>
                    Add
                </Button>
            </div>
        </section>
    );
}
