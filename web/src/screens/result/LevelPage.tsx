import {
    fillsBetween,
    gemFor,
    type Level,
    type LevelFill,
    levelPay,
    type PiDigits,
    type Tier,
} from "@spidrun/core";
import { createSignal, onCleanup, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn, EASE_OUT, isCalm } from "../../lib/motion";
import { startShow } from "../../lib/show";
import { part, settle, smooth } from "../../lib/timeline";
import { ChestArt } from "../../ui/chestArt";
import { Gem } from "../../ui/Gem";
import { gemColor } from "../../ui/gemArt";
import { CoinIcon } from "../../ui/icons";
import { onPageKey } from "../../ui/onKey";
import { Actions } from "./Actions";
import { type Aura, aura } from "./aura";
import type { ResultProps } from "./endings";
import { Gifts } from "./Gifts";
import styles from "./LevelPage.module.scss";

/** With more levels than this at once each one goes by quickly. */
const FEW = 2;
/** All the quick ones together, in ms. */
const QUICK = 5000;
/** The gem at the height of a tenth level: at most this wide, and this share of the page above the button. */
const BIG = { most: 210, share: 0.34, middle: 0.36 } as const;

/** The gifts of a tenth level come one after another, once its name is there. */
function standUp(gifts: HTMLDivElement): void {
    onMount(() => {
        for (const [i, gift] of [...gifts.children].entries()) {
            comeIn(gift, 260 + 130 * i, "translateY(26px) scale(0.6)", 460);
        }
    });
}

/** Picks up speed and keeps it, for a bar that is about to be full. */
const speedUp = (k: number): number => k * k * (2.3 - 1.3 * k);

/** Where the gem goes on a tenth level, from its place on the page. */
interface Flight {
    x: number;
    y: number;
    scale: number;
    /** How far the color has to spread to fill the page. */
    reach: number;
}

/**
 * The XP a session earned. The level changes at the moment its bar is full, as often as it takes; on a tenth level its
 * color floods the page. Everything is saved already, so hurrying or closing it changes nothing.
 */
export function LevelPage(
    props: Omit<ResultProps, "outcome"> & {
        outcome: Record<"before" | "after", { level: Level }>;
        pi: PiDigits;
        /** Its XP was doubled. */
        doubled?: boolean;
        /** Only the moment of a tenth level that was reached before. */
        again?: boolean;
    },
) {
    const { before, after } = props.outcome;
    const fills = fillsBetween(before.level, after.level);
    const ups = after.level.level - before.level.level;
    /** Only the last tenth of them gets the whole page. */
    const tenth = Math.floor(after.level.level / 10) * 10;
    const show = startShow();
    const [level, setLevel] = createSignal(before.level.level);
    const [isNew, setNew] = createSignal(false);
    /** What is in the bar, and what was added so far. */
    const [bar, setBar] = createSignal({ into: before.level.into, needs: before.level.needs, given: 0 });
    /** What the levels passed so far have paid. */
    const [paid, setPaid] = createSignal<{ coins: number; chests: readonly Tier[] }>({
        coins: 0,
        chests: [],
    });
    const [phase, setPhase] = createSignal<"rest" | "charge" | "up">("rest");
    const [color, setColor] = createSignal("");
    const [charge, setCharge] = createSignal(0);
    /** The tenth level that has the page, and whether it waits for the button. */
    const [flooded, setFlooded] = createSignal(false);
    const [waits, setWaits] = createSignal(false);
    const [ready, setReady] = createSignal(false);
    let page!: HTMLElement;
    let flight!: HTMLDivElement;
    let flood!: HTMLDivElement;
    let around!: HTMLDivElement;
    let prop!: HTMLDivElement;
    let light!: HTMLSpanElement;
    let title!: HTMLHeadingElement;
    let spent!: HTMLElement;
    let gifts: HTMLDivElement | undefined;
    let prize!: HTMLElement;
    let content!: HTMLDivElement;
    let back: Aura | undefined;
    let goOn = (): void => {};

    const put = ({ from, needs }: LevelFill, given: number, added: number): void => {
        const whole = Math.round(added);
        setBar({ into: from + added, needs, given: given + whole });
    };

    /** Where the gem has to go, measured when it is about to. */
    const measure = (): Flight => {
        const box = prop.getBoundingClientRect();
        const all = page.getBoundingClientRect();
        const room = all.height - (page.querySelector("[data-actions]")?.clientHeight ?? 0);
        const size = Math.min(BIG.most, room * BIG.share);
        const middle = room * BIG.middle;
        page.style.setProperty("--say", `${middle + size / 2 + 18}px`);

        return {
            x: all.left + all.width / 2 - (box.left + box.width / 2),
            y: all.top + middle - (box.top + box.height / 2),
            scale: size / box.width,
            reach: Math.hypot(all.width / 2, all.height - middle),
        };
    };

    const fly = ({ x, y, scale }: Flight, k: number): void => {
        flight.style.transform = `translate(${x * k}px, ${y * k}px) scale(${1 + (scale - 1) * k})`;
    };
    const spread = ({ x, y, reach }: Flight, gem: number, k: number): void => {
        // The circle is 400 px wide and soft at its edge.
        flood.style.transform = `translate(${x * gem}px, ${y * gem}px) scale(${(reach * k) / 190})`;
    };

    /** The gem turns to light while it is drawn together. */
    const glow = (k: number): void => {
        light.style.opacity = String(0.92 * k ** 2.6);
        prop.style.transform = `scale(${1 - 0.1 * smooth(k)})`;
    };

    /** What was at the end of the bar jumps up to its place under the title, and the next prize takes the empty spot. */
    const bringUp = (from: DOMRect, before: number): void => {
        const things = [...(gifts?.children ?? [])];

        for (const [i, thing] of things.entries()) {
            const to = (thing.firstElementChild ?? thing).getBoundingClientRect();
            const x = from.left + from.width / 2 - (to.left + to.width / 2);
            const y = from.top + from.height / 2 - (to.top + to.height / 2);

            if (i < before) {
                thing.animate(
                    [{ transform: "none" }, { transform: "scale(1.12)", offset: 0.4 }, { transform: "none" }],
                    { duration: 340, easing: "ease-out" },
                );
                continue;
            }

            thing.firstElementChild?.animate(
                [
                    { transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})` },
                    { transform: `translate(${x * 0.42}px, ${-34 - 8 * i}px) scale(1.2)`, offset: 0.58 },
                    { transform: "none" },
                ],
                { duration: 620, delay: 90 * i, fill: "backwards", easing: "cubic-bezier(0.35, 0, 0.3, 1)" },
            );
            thing.lastElementChild?.animate(
                { opacity: [0, 1], transform: ["translateX(-8px)", "none"] },
                { duration: 260, delay: 480 + 90 * i, fill: "backwards", easing: EASE_OUT },
            );
        }

        prize.animate(
            [
                { opacity: 0, transform: "scale(0.3)" },
                { opacity: 1, transform: "scale(1.14)", offset: 0.6 },
                { opacity: 1, transform: "none" },
            ],
            { duration: 360, delay: 420, fill: "backwards", easing: "ease-out" },
        );
    };

    /** The light takes the new shape, and the color comes back. */
    const change = (next: number, isLoud: boolean): void => {
        const pay = levelPay(next);
        const from = prize.getBoundingClientRect();
        const before = gifts?.childElementCount ?? 0;
        setLevel(next);
        setPaid((all) => ({ coins: all.coins + pay.coins, chests: [...all.chests, ...pay.chests] }));
        setNew(true);
        light.style.opacity = "0";
        prop.style.transform = "";

        if (show.isFast) {
            return;
        }

        light.animate({ opacity: [1, 0.6, 0], offset: [0, 0.2, 1] }, { duration: 900, easing: "ease-out" });
        prop.animate(
            [
                { transform: "scale(0.9)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
                { transform: `scale(${isLoud ? 1.14 : 1.09})`, offset: 0.38, easing: "ease-in-out" },
                { transform: "scale(0.99)", offset: 0.74, easing: "ease-in-out" },
                { transform: "none" },
            ],
            { duration: 1000 },
        );
        title.animate(
            [
                { opacity: 0, transform: "scale(0.7)" },
                { opacity: 1, transform: "scale(1.08)", offset: 0.55 },
                { transform: "none" },
            ],
            { duration: 420, easing: "cubic-bezier(0.3, 0.6, 0.3, 1)" },
        );
        bringUp(from, before);
        // The full bar lets go of its light instead of snapping back to empty.
        spent.animate({ opacity: [1, 0] }, { duration: 520, easing: "ease-out" });
        back?.burst(color());
        feedback("level");
    };

    /** A tenth level has the page until the button is pressed, and then goes back to its place. */
    const holdTenth = async (to: Flight): Promise<void> => {
        await show.move(950, (k) => spread(to, 1, smooth(k)));
        setWaits(true);
        await new Promise<void>((resolve) => {
            goOn = resolve;
        });
        setWaits(false);

        if (props.again) {
            props.onDone();
            return;
        }

        show.slow();
        setFlooded(false);
        await show.move(820, (k) => {
            fly(to, 1 - smooth(k));
            spread(to, 1 - smooth(k), 1 - smooth(k));
        });
        flight.style.transform = "";
    };

    const run = async (): Promise<void> => {
        let given = 0;
        await show.rest(420);

        for (const fill of fills) {
            const next = fill.level + 1;
            const added = fill.to - fill.from;
            const isFull = next <= after.level.level;
            const isBig = isFull && next === tenth;
            const isBrief = ups > FEW && !isBig;
            const long = isBrief ? Math.min(900, QUICK / ups) : 900 + 1100 * (added / fill.needs);
            const last = isBrief ? long * 0.6 : Math.min(long * 0.8, isBig ? 1250 : 1000);
            let to: Flight | null = null;
            let isCharging = false;

            const begin = (): void => {
                isCharging = true;
                setNew(false);
                setColor(gemColor(gemFor(next)));
                setCharge(last);
                back?.gather(last, color());

                if (isBig) {
                    setPhase("rest");
                    to = measure();
                    setFlooded(true);
                } else {
                    setPhase("charge");
                }
            };

            await show.move(long, (k) => {
                put(fill, given, added * (isFull ? speedUp(k) : settle(k)));
                const near = part(k * long, long - last, last);

                if (isFull && near > 0) {
                    if (!isCharging) {
                        begin();
                    }

                    glow(near);

                    if (to) {
                        fly(to, smooth(near));
                    }
                }
            });
            given += added;

            if (!isFull) {
                break;
            }

            const { needs } = fills.find(({ level }) => level === next) ?? after.level;
            setBar({ into: 0, needs, given });
            change(next, isBig);

            if (to) {
                await holdTenth(to);

                if (props.again) {
                    return;
                }
            } else {
                setPhase("up");
                await show.rest(isBrief ? 90 : 1150);

                if (!isBrief || next === after.level.level) {
                    setPhase("rest");
                }
            }
        }

        await show.rest(320);
        setReady(true);
    };

    onMount(() => {
        back = aura(around, props.pi.slice(1, 400), prop.clientWidth / 2, tenth > before.level.level ? 6 : 3);
        comeIn(content, 0, "translateY(12px)", 340);

        if (!isCalm()) {
            prop.animate(
                { transform: ["scale(0.7)", "none"], opacity: [0, 1] },
                { duration: 420, easing: EASE_OUT },
            );
        }

        void run();
        onCleanup(() => {
            back?.stop();
            show.stop();
        });
    });

    onPageKey((event) => {
        if (!["Enter", " ", "Escape"].includes(event.key)) {
            return;
        }

        if (!ready() && !waits()) {
            event.preventDefault();
            show.hurry();
        } else if (event.key === "Escape") {
            event.preventDefault();

            if (waits()) {
                goOn();
            } else {
                props.onDone();
            }
        }
    });

    const coming = () => levelPay(level() + 1);
    const left = () => bar().needs - Math.round(bar().into);

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Enter, Space and Escape hurry it too, through onKey.
        <main
            ref={page}
            class={styles.page}
            data-phase={phase()}
            data-flooded={flooded() || undefined}
            data-again={props.again || undefined}
            style={{ "--gem": color() || undefined, "--charge": `${charge()}ms` }}
            onClick={() => show.hurry()}
        >
            <div class={styles.wash} />
            <div ref={content} class={styles.content}>
                <div class={styles.stage}>
                    <div ref={flood} class={styles.flood} />
                    <div ref={flight} class={styles.flight}>
                        <div class={styles.lift}>
                            <div ref={around} class={styles.around} aria-hidden="true" />
                            <div ref={prop} class={styles.prop}>
                                <Gem level={level()} />
                                <span ref={light} class={styles.light}>
                                    <Gem level={level()} />
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
                <div class={styles.words} data-paid={paid().coins > 0 || undefined}>
                    <div class={styles.title}>
                        <h1 ref={title} data-stat="level">
                            Level {count(level())}
                            {isNew() ? "!" : ""}
                        </h1>
                    </div>
                    <Show when={ups > 0}>
                        <div class={styles.paid}>
                            <Gifts ref={(el) => (gifts = el)} line {...paid()} />
                        </div>
                    </Show>
                    <div class={styles.road} aria-hidden="true">
                        <div class={styles.bar}>
                            <i
                                style={{ transform: `translateX(${100 * (bar().into / bar().needs - 1)}%)` }}
                            />
                            <i ref={spent} class={styles.spent} />
                        </div>
                        <span class={styles.prize}>
                            <span ref={prize}>
                                <Show when={coming().chests[0]} fallback={<CoinIcon />}>
                                    {(tier) => <ChestArt tier={tier()} />}
                                </Show>
                            </span>
                        </span>
                    </div>
                    <p>
                        <b data-stat="xp">
                            +{count(bar().given)} XP{props.doubled ? ", doubled" : ""}
                        </b>
                        <span>
                            {count(left())} to level {count(level() + 1)}
                        </span>
                    </p>
                </div>
            </div>
            <Show when={waits()}>
                <div ref={(el) => onMount(() => comeIn(el, 0, "translateY(22px)", 520))} class={styles.say}>
                    <h2>
                        Level {count(level())}
                        {props.again ? "" : "!"}
                    </h2>
                    <Gifts ref={standUp} {...levelPay(level())} />
                </div>
            </Show>
            <Actions
                {...props}
                actions={waits() ? [{ label: props.again ? "Close" : "Continue" }] : props.actions}
                ready={ready() || waits()}
                onDone={() => (waits() ? goOn() : props.onDone())}
            />
        </main>
    );
}
