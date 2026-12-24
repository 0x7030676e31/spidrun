import {
    fillsBetween,
    gemFor,
    type Level,
    type LevelFill,
    type LevelPay,
    levelPay,
    type PiDigits,
} from "@spidrun/core";
import { createSignal, onCleanup, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn, EASE_OUT, isCalm } from "../../lib/motion";
import { startShow } from "../../lib/show";
import { part, settle, smooth } from "../../lib/timeline";
import { Gem } from "../../ui/Gem";
import { gemColor } from "../../ui/gemArt";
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
/** The gem when it has the page: at most this wide, and this share of the page above the button. */
const TENTH = { most: 210, share: 0.34 } as const;
const USUAL = { most: 180, share: 0.3 } as const;
/** Its middle, as a share of the same. A low page needs more of it for the words. */
const middleIn = (room: number): number => room * (room < 340 ? 0.27 : 0.36);

/** The gifts come one after another, once its name is there. */
function standUp(gifts: HTMLDivElement): void {
    onMount(() => {
        for (const [i, gift] of [...gifts.children].entries()) {
            comeIn(gift, 260 + 130 * i, "translateY(26px) scale(0.6)", 460);
        }
    });
}

/** Picks up speed and keeps it, for a bar that is about to be full. */
const speedUp = (k: number): number => k * k * (2.3 - 1.3 * k);

/** Where the gem goes to have the page, from its place above the bar. */
interface Flight {
    x: number;
    y: number;
    scale: number;
    /** How far the color has to spread to fill the page. */
    reach: number;
}

/** A level that has the page, with everything the levels up to it brought. */
interface Moment {
    level: number;
    pay: LevelPay;
    /** Nothing comes after it, so it stays. */
    isLast: boolean;
}

/**
 * The XP a session earned. The level changes at the moment its bar is full, as often as it takes. The last one reached
 * gets the page, and so does a tenth level, whose color floods it. Everything is saved already, so hurrying or closing
 * it changes nothing.
 */
export function LevelPage(
    props: Omit<ResultProps, "outcome"> & {
        outcome: Record<"before" | "after", { level: Level }>;
        pi: PiDigits;
        /** Its XP was doubled. */
        doubled?: boolean;
        /** Only the moment of a level that was reached before. */
        again?: boolean;
    },
) {
    const { before, after } = props.outcome;
    const fills = fillsBetween(before.level, after.level);
    const ups = after.level.level - before.level.level;
    /** Only the last tenth of them floods the page. */
    const tenth = Math.floor(after.level.level / 10) * 10;
    const gained = fills.reduce((sum, { from, to }) => sum + to - from, 0);
    const show = startShow();
    const [level, setLevel] = createSignal(before.level.level);
    const [isNew, setNew] = createSignal(false);
    /** What is in the bar, and what was added so far. */
    const [bar, setBar] = createSignal({ into: before.level.into, needs: before.level.needs, given: 0 });
    const [phase, setPhase] = createSignal<"rest" | "charge" | "up">("rest");
    const [color, setColor] = createSignal("");
    const [charge, setCharge] = createSignal(0);
    /** The words leave as soon as a level is about to take the page. */
    const [taken, setTaken] = createSignal(false);
    const [moment, setMoment] = createSignal<Moment | null>(null);
    const [ready, setReady] = createSignal(false);
    let page!: HTMLElement;
    let flight!: HTMLDivElement;
    let flood!: HTMLDivElement;
    let around!: HTMLDivElement;
    let prop!: HTMLDivElement;
    let light!: HTMLSpanElement;
    let title!: HTMLHeadingElement;
    let spent!: HTMLElement;
    let content!: HTMLDivElement;
    let back: Aura | undefined;
    let goOn = (): void => {};

    const put = ({ from, needs }: LevelFill, given: number, added: number): void => {
        const whole = Math.round(added);
        setBar({ into: from + added, needs, given: given + whole });
    };

    /** Where the gem has to go, measured when it is about to. */
    const measure = ({ most, share }: { most: number; share: number }): Flight => {
        const box = prop.getBoundingClientRect();
        const all = page.getBoundingClientRect();
        const room = all.height - (page.querySelector("[data-actions]")?.clientHeight ?? 0);
        const size = Math.min(most, room * share);
        const middle = middleIn(room);
        page.style.setProperty("--say", `${middle + size / 2 + 18}px`);

        return {
            x: all.left + all.width / 2 - (box.left + box.width / 2),
            y: all.top + middle - (box.top + box.height / 2),
            // It may be drawn larger than it is by the level before.
            scale: size / prop.offsetWidth,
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

    /** The light takes the new shape, and the color comes back. */
    const change = (next: number, isLoud: boolean): void => {
        setLevel(next);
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
        // The full bar lets go of its light instead of snapping back to empty.
        spent.animate({ opacity: [1, 0] }, { duration: 520, easing: "ease-out" });
        back?.burst(color());
        feedback("level");
    };

    /** A tenth level on the way to another has the page until the button is pressed, and then goes back to its place. */
    const holdTenth = async (to: Flight): Promise<void> => {
        await new Promise<void>((resolve) => {
            goOn = resolve;
        });
        setMoment(null);
        show.slow();
        setTaken(false);
        await show.move(820, (k) => {
            fly(to, 1 - smooth(k));
            spread(to, 1 - smooth(k), 1 - smooth(k));
        });
        flight.style.transform = "";
    };

    const run = async (): Promise<void> => {
        let given = 0;
        let owed: LevelPay = { coins: 0, chests: [] };
        await show.rest(420);

        for (const fill of fills) {
            const next = fill.level + 1;
            const added = fill.to - fill.from;
            const isFull = next <= after.level.level;
            const isBig = isFull && next === tenth;
            const isLast = next === after.level.level;
            const isHeld = isBig || isLast;
            const isBrief = ups > FEW && !isHeld;
            const long = isBrief ? Math.min(900, QUICK / ups) : 900 + 1100 * (added / fill.needs);
            const last = isBrief ? long * 0.6 : Math.min(long * 0.8, isHeld ? 1250 : 1000);
            let to: Flight | null = null;
            let isCharging = false;

            const begin = (): void => {
                isCharging = true;
                setNew(false);
                setColor(gemColor(gemFor(next)));
                setCharge(last);
                back?.gather(last, color());

                setPhase(isBig ? "rest" : "charge");

                if (isHeld) {
                    to = measure(isBig ? TENTH : USUAL);
                    setTaken(true);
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

            const pay = levelPay(next);
            owed = { coins: owed.coins + pay.coins, chests: [...owed.chests, ...pay.chests] };

            if (to) {
                const flight: Flight = to;
                setPhase(isBig ? "rest" : "up");

                if (isBig) {
                    await show.move(950, (k) => spread(flight, 1, smooth(k)));
                } else {
                    await show.rest(420);
                }

                setMoment({ level: next, pay: owed, isLast });

                if (isLast) {
                    setReady(true);
                    return;
                }

                owed = { coins: 0, chests: [] };
                await holdTenth(flight);
            } else {
                setPhase("up");
                await show.rest(isBrief ? 90 : 1150);

                if (!isBrief) {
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

    const passes = () => moment()?.isLast === false;
    const leave = (): void => (passes() ? goOn() : props.onDone());

    onPageKey((event) => {
        if (!["Enter", " ", "Escape"].includes(event.key)) {
            return;
        }

        if (!ready() && !moment()) {
            event.preventDefault();
            show.hurry();
        } else if (event.key === "Escape") {
            event.preventDefault();

            leave();
        }
    });

    const left = () => bar().needs - Math.round(bar().into);

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Enter, Space and Escape hurry it too, through onKey.
        <main
            ref={page}
            class={styles.page}
            data-phase={phase()}
            data-taken={taken() || undefined}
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
                <div class={styles.words} inert={taken()}>
                    <h1 ref={title} data-stat="level">
                        Level {count(level())}
                        {isNew() ? "!" : ""}
                    </h1>
                    <div class={styles.bar} aria-hidden="true">
                        <i style={{ transform: `translateX(${100 * (bar().into / bar().needs - 1)}%)` }} />
                        <i ref={spent} class={styles.spent} />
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
            <Show when={moment()}>
                {(held) => (
                    <div
                        ref={(el) => onMount(() => comeIn(el, 0, "translateY(22px)", 520))}
                        class={styles.say}
                    >
                        <h2>
                            Level {count(held().level)}
                            {props.again ? "" : "!"}
                        </h2>
                        <Show when={held().isLast && !props.again}>
                            <p>
                                <b>
                                    +{count(gained)} XP{props.doubled ? ", doubled" : ""}
                                </b>
                                <span>
                                    {count(after.level.needs - after.level.into)} to level{" "}
                                    {count(after.level.level + 1)}
                                </span>
                            </p>
                        </Show>
                        <Gifts ref={standUp} {...held().pay} />
                    </div>
                )}
            </Show>
            <Actions
                {...props}
                actions={
                    props.again ? [{ label: "Close" }] : passes() ? [{ label: "Continue" }] : props.actions
                }
                ready={ready() || moment() !== null}
                onDone={leave}
            />
        </main>
    );
}
