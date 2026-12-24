import type { Overview, PiDigits } from "@spidrun/core";
import { createEffect, createMemo, createSignal, For, onMount, Show } from "solid-js";

import { count } from "../../lib/format";
import { comeIn, isCalm } from "../../lib/motion";
import { whenChanged } from "../../lib/whenChanged";
import { Button } from "../../ui/Button";
import { BackIcon, HeartIcon } from "../../ui/icons";
import { onEscape, onKey } from "../../ui/onKey";
import { Rho } from "../../ui/Rho";
import { PadLine } from "../profile/PadLine";
import styles from "./Room.module.scss";
import { drawRings, ringsHalf } from "./rings";

const MODES = [
    { id: "ranked", name: "Ranked" },
    { id: "mercy", name: "No Mercy" },
] as const;

type RoomMode = (typeof MODES)[number]["id"];

const EMBERS = 22;
const EMBER_COLORS = ["#ffb02e", "#ff7a2e", "#ffd86b"];
const RING_DIGITS = 400;

interface RoomProps {
    overview: Overview;
    pi: PiDigits;
    /** Opened for a No Mercy run. */
    hard: boolean;
    /** No Mercy is picked, so everything around the room turns red too. */
    onHeat: (isHot: boolean) => void;
    onStart: (mode: RoomMode) => void;
    onBack: () => void;
}

const between = (low: number, high: number): number => low + Math.random() * (high - low);

function aimOf({ best, today }: Overview): string {
    if (best.ranked === 0) {
        return "How far can you get?";
    }

    return today.reached ? "Beat your best" : `Reach ${count(today.goal)} today`;
}

/** Before a run: pick the mode, see how the last ones went, start. */
export function Room(props: RoomProps) {
    let page!: HTMLElement;
    let who!: HTMLDivElement;
    let words!: HTMLDivElement;
    let history!: HTMLElement;
    let choice!: HTMLDivElement;
    let start!: HTMLDivElement;
    const [isHard, setHard] = createSignal(props.hard);
    const mode = (): RoomMode => (isHard() ? "mercy" : "ranked");
    const pick = (next: RoomMode): void => {
        if (next !== mode()) {
            setHard(next === "mercy");
        }
    };

    createEffect(() => props.onHeat(isHard()));

    whenChanged(isHard, (hard) => {
        if (isCalm()) {
            return;
        }

        who.animate(
            hard
                ? [
                      { transform: "scale(0.82, 0.74)" },
                      { transform: "scale(1.1, 1.14)", offset: 0.4 },
                      { transform: "scale(0.98)", offset: 0.72 },
                      { transform: "none" },
                  ]
                : [
                      { transform: "scale(0.92)" },
                      { transform: "scale(1.03)", offset: 0.5 },
                      { transform: "none" },
                  ],
            { duration: hard ? 480 : 340, easing: "ease-out" },
        );

        for (const part of [...words.children, history]) {
            comeIn(part, hard ? 120 : 0, "translateY(6px)", 260);
        }
    });

    onEscape(() => props.onBack());

    onKey((event) => {
        if (
            (event.key === "ArrowLeft" || event.key === "ArrowRight") &&
            !document.querySelector("dialog[open]")
        ) {
            event.preventDefault();
            pick(event.key === "ArrowRight" ? "mercy" : "ranked");
            choice.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
        }
    });

    onMount(() => {
        const home = page.getBoundingClientRect();
        const from = choice.lastElementChild?.getBoundingClientRect() ?? home;
        const [x, y] = [from.left - home.left + from.width / 2, from.top - home.top + from.height / 2];

        page.style.setProperty("--x", `${x}px`);
        page.style.setProperty("--y", `${y}px`);
        // The spot is 200 px wide and solid to 80% of that.
        page.style.setProperty(
            "--far",
            (Math.hypot(Math.max(x, home.width - x), home.height - y) / 80).toFixed(2),
        );
        start.querySelector("button")?.focus({ preventScroll: true });
    });

    return (
        <main ref={page} class={styles.room} data-hard={isHard() || undefined}>
            <div class={styles.heat} aria-hidden="true">
                <i class={styles.spot} />
                <i class={styles.fire} />
            </div>
            <Show when={!isCalm()}>
                <div class={styles.embers} aria-hidden="true">
                    {Array.from({ length: EMBERS }, () => (
                        <Ember />
                    ))}
                </div>
            </Show>
            <header>
                <button type="button" class={styles.back} aria-label="Back" onClick={() => props.onBack()}>
                    <BackIcon />
                </button>
                <div ref={choice} class={styles.choice} role="radiogroup" aria-label="Mode">
                    <i aria-hidden="true" />
                    <For each={MODES}>
                        {({ id, name }) => (
                            // biome-ignore lint/a11y/useSemanticElements: a radio input can't be drawn as half of a switch.
                            <button
                                type="button"
                                role="radio"
                                aria-checked={mode() === id}
                                tabIndex={mode() === id ? 0 : -1}
                                onClick={() => pick(id)}
                            >
                                {name}
                            </button>
                        )}
                    </For>
                </div>
            </header>
            <div class={styles.middle}>
                <div ref={who} class={styles.who}>
                    <Rings pi={props.pi} />
                    <Rho mood={isHard() ? "angry" : "running"} />
                </div>
                <div ref={words} class={styles.words}>
                    <h1>{isHard() ? "One mistake ends it" : aimOf(props.overview)}</h1>
                    <div class={styles.description}>
                        <p aria-hidden={isHard()} data-hidden={isHard() || undefined}>
                            <span aria-hidden="true">
                                <HeartIcon />
                                <HeartIcon />
                                <HeartIcon />
                            </span>
                            Three&nbsp;lives, no&nbsp;time&nbsp;limit
                        </p>
                        <p aria-hidden={!isHard()} data-hidden={!isHard() || undefined}>
                            Time runs out too. Every right digit buys you more.
                        </p>
                    </div>
                </div>
            </div>
            <section ref={history} class={styles.history} aria-label="Your runs">
                <History
                    best={props.overview.best[mode()]}
                    runs={props.overview.recent[mode()]}
                    none={isHard() ? "No runs yet." : "Your runs will show up here."}
                />
            </section>
            <div ref={start} class={styles.foot}>
                <Button kind="main" onClick={() => props.onStart(mode())}>
                    {isHard() ? "Bring it on" : "Start"}
                </Button>
                <PadLine fixed={isHard()} />
            </div>
        </main>
    );
}

/** The best run and the last few as bars, the latest on the right. */
function History(props: { best: number; runs: readonly number[]; none: string }) {
    const top = createMemo(() => Math.max(1, ...props.runs));
    const isLast = (i: number): boolean => i === props.runs.length - 1;

    return (
        <Show when={props.runs.length > 0} fallback={<p class={styles.none}>{props.none}</p>}>
            <div class={styles.sum}>
                <p>
                    <b>{count(props.best)}</b>
                    <span>Your best</span>
                </p>
                <p>
                    <b>{count(props.runs.at(-1) ?? 0)}</b>
                    <span>Last run</span>
                </p>
            </div>
            {/* A single bar says nothing. */}
            <Show when={props.runs.length > 1}>
                <div
                    class={styles.runs}
                    role="img"
                    aria-label={`Last runs: ${props.runs.map(count).join(", ")}`}
                >
                    <For each={props.runs}>
                        {(run, i) => (
                            <i
                                class={styles.run}
                                data-look={run === props.best ? "best" : isLast(i()) ? "last" : undefined}
                                style={{ "--tall": run / top(), "--i": i() }}
                            >
                                {count(run)}
                            </i>
                        )}
                    </For>
                </div>
            </Show>
        </Show>
    );
}

/** Circles of pi around Rho, turning slowly. Drawn once in each color. */
function Rings(props: { pi: PiDigits }) {
    let box!: HTMLDivElement;

    const draw = (canvas: HTMLCanvasElement, first: 0 | 1): void => {
        onMount(() => {
            const radius = (box.parentElement?.clientWidth ?? 0) * 0.66;
            box.style.setProperty("--half", `${ringsHalf(radius)}px`);
            // Without its font a digit would be measured and drawn in another one.
            void document.fonts.load("700 16px 'JetBrains Mono'").then(() =>
                drawRings(canvas, {
                    digits: props.pi.slice(1, RING_DIGITS),
                    radius,
                    color: getComputedStyle(canvas).color,
                    first,
                }),
            );
        });
    };

    return (
        <div ref={box} class={styles.rings} aria-hidden="true">
            {(["cool", "hot"] as const).map((look) => (
                <div data-look={look}>
                    <canvas ref={(canvas) => draw(canvas, 0)} />
                    <canvas ref={(canvas) => draw(canvas, 1)} />
                </div>
            ))}
        </div>
    );
}

function Ember() {
    const life = between(2.4, 5);

    return (
        <i
            class={styles.ember}
            style={{
                left: `${between(0, 100)}%`,
                "--size": `${between(3, 7)}px`,
                "--drift": `${between(-34, 34)}px`,
                "--rise": `${-between(40, 95)}dvh`,
                "--color": EMBER_COLORS[Math.floor(between(0, EMBER_COLORS.length))],
                "animation-duration": `${life}s`,
                "animation-delay": `${-between(0, life)}s`,
            }}
        />
    );
}
