import {
    type Chest,
    fillsBetween,
    gemFor,
    type Level,
    type LevelFill,
    type LevelPay,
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
import { Bar } from "../../ui/Bar";
import { Gem } from "../../ui/Gem";
import { gemColor } from "../../ui/gemArt";
import { ShareButton } from "../share/ShareButton";
import { Actions } from "./Actions";
import { type Aura, aura } from "./aura";
import type { ResultProps } from "./endings";
import { type Flood, flood, type Rank } from "./flood";
import { onResultKeys } from "./keys";
import styles from "./LevelPage.module.scss";
import { type Pay, Pocket } from "./Pocket";
import { gulp } from "./stream";
import { type Beat, beatsOf } from "./tempo";

/** The bar goes on for what is left so long after the last level came, and takes that long, in ms. */
const [LEFT_AFTER, LEFT] = [240, 760];
/** Levels that come sooner than this after each other pay together. */
const APART = 170;
/** The flash of a level with its whole moment, and how much of the time until the next one a brief one has, in ms. */
const FLASH = 900;
const BRIEF = 0.8;
/** Circles of digits around the gem, and how many a level of any rank lights up. */
const CIRCLES = { usual: 2, big: 6 } as const;

const rankOf = (level: number): Rank | 0 =>
    level % 1000 === 0 ? 3 : level % 100 === 0 ? 2 : level % 10 === 0 ? 1 : 0;

/** Picks up speed and keeps it, for a bar that is about to be full. */
const speedUp = (k: number): number => k * k * (2.3 - 1.3 * k);

const CLOSE = [{ label: "Close" }] as const;

const NOTHING: LevelPay = { coins: 0, chests: [] };
const both = (a: LevelPay, b: LevelPay): LevelPay => ({
    coins: a.coins + b.coins,
    chests: [...a.chests, ...b.chests],
});

/**
 * The XP a session earned. The level changes at the moment its bar is full, as often as it takes, and what it
 * brings flies out of it right then. Every level has the same moment, only more of it for a tenth, a hundredth and a
 * thousandth. Everything is saved already, so hurrying or closing it changes nothing.
 */
export function LevelPage(
    props: Omit<ResultProps, "outcome"> & {
        outcome: Record<"before" | "after", { level: Level; coins?: number; chests?: readonly Chest[] }>;
        pi: PiDigits;
        /** Its XP was doubled. */
        doubled?: boolean;
        /** Only the moment of a level that was reached before. */
        again?: boolean;
    },
) {
    const { before, after } = props.outcome;
    const fills = fillsBetween(before.level, after.level);
    const reached = Array.from(
        { length: after.level.level - before.level.level },
        (_, i) => before.level.level + i + 1,
    );
    /** All that these levels bring. */
    const whole = reached.map(levelPay).reduce(both, NOTHING);
    const owns = !props.again &&
        after.coins !== undefined && {
            coins: after.coins,
            chests: (tier: Tier) => after.chests?.filter((one) => one.tier === tier).length ?? 0,
        };
    /** One for each level that is reached. What is left after them fills for a level that isn't. */
    const beats = beatsOf(
        fills
            .slice(0, reached.length)
            .map(({ level, from, to, needs }) => ({ rank: rankOf(level + 1), share: (to - from) / needs })),
    );
    const show = startShow();
    const [level, setLevel] = createSignal(before.level.level);
    /** The level its bar leads to. It stays a moment after that is there, with nothing left. */
    const [aim, setAim] = createSignal(before.level.level + 1);
    /** What is in the bar, and what was added so far. */
    const [bar, setBar] = createSignal({ into: before.level.into, needs: before.level.needs, given: 0 });
    const [phase, setPhase] = createSignal<"rest" | "charge" | "up">("rest");
    const [rank, setRank] = createSignal<Rank | 0>(0);
    const [color, setColor] = createSignal(gemColor(gemFor(before.level.level)));
    const [charge, setCharge] = createSignal(0);
    const [ready, setReady] = createSignal(false);
    let around!: HTMLDivElement;
    let lift!: HTMLDivElement;
    let prop!: HTMLDivElement;
    let light!: HTMLSpanElement;
    let title!: HTMLHeadingElement;
    let spent: HTMLElement | undefined;
    let content!: HTMLDivElement;
    let sea!: HTMLCanvasElement;
    let back: Aura | undefined;
    let tide: Flood | undefined;
    let pay: Pay | undefined;

    /** The page around the gem takes part in a larger level. */
    const rise = (next: Rank | 0): void => {
        setRank(next);

        if (next !== 0) {
            tide?.spread(next, color());
        } else {
            tide?.leave();
        }
    };

    /** The gem turns to light while it is drawn together. */
    const glow = (k: number): void => {
        light.style.opacity = String(0.92 * k ** 2.6);
        prop.style.transform = `scale(${1 - 0.1 * smooth(k)})`;
    };

    /** The light takes the new shape, and the color comes back. `brief` is the time there is for it when more follow. */
    const change = (next: number, brief?: number): void => {
        setLevel(next);
        setColor(gemColor(gemFor(next)));
        light.style.opacity = "0";
        prop.style.transform = "";

        if (show.isFast) {
            return;
        }

        const most = 0.03 * rankOf(next);

        if (brief !== undefined) {
            const time = { duration: Math.min(420, brief), easing: "ease-out" };
            light.animate({ opacity: [0.75, 0] }, time);
            prop.animate({ transform: ["none", `scale(${1.07 + most})`, "none"], offset: [0, 0.3, 1] }, time);
            title.animate(
                { transform: ["none", `scale(${1.08 + most})`, "none"], offset: [0, 0.3, 1] },
                time,
            );
            back?.burst(color(), true);
            feedback("level");
            return;
        }

        light.animate({ opacity: [1, 0.6, 0], offset: [0, 0.2, 1] }, { duration: FLASH, easing: "ease-out" });
        prop.animate(
            [
                { transform: "scale(0.9)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
                { transform: `scale(${1.09 + most})`, offset: 0.38, easing: "ease-in-out" },
                { transform: "scale(0.99)", offset: 0.74, easing: "ease-in-out" },
                { transform: "none" },
            ],
            { duration: 1000 },
        );
        title.animate(
            [
                { transform: "scale(0.8)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
                { transform: `scale(${1.16 + 0.04 * rankOf(next)})`, offset: 0.4, easing: "ease-in-out" },
                { transform: "none" },
            ],
            { duration: 560 },
        );
        back?.burst(color());
        feedback("level");
    };

    /** The bar of the next level takes the place of a full one, which fades instead of snapping back to empty. */
    const start = (next: Level, given: number): void => {
        if (aim() !== next.level + 1 && !show.isFast) {
            spent?.animate(
                { opacity: [1, 0], backgroundColor: ["var(--go)", "var(--go)"] },
                { duration: 320, easing: "ease-out" },
            );
        }

        setAim(next.level + 1);
        setBar({ into: next.into, needs: next.needs, given });
    };

    /** Fills the bar of one level, and gathers light before the last one. */
    const fillUp = async (
        fill: LevelFill,
        { fill: long, isBrief }: Beat,
        isFirst: boolean,
        given: number,
    ) => {
        const added = fill.to - fill.from;
        const next = fill.level + 1;
        const last = isBrief ? 0 : Math.min(long * 0.8, 1000 + 120 * rankOf(next));
        // In a row the bar keeps its speed from one level to the next.
        const pace = beats.length > 2 && !isFirst ? (k: number) => k : speedUp;
        let isCharging = false;

        await show.move(long, (k) => {
            const now = added * pace(k);
            setBar({ into: fill.from + now, needs: fill.needs, given: given + Math.round(now) });
            const near = last > 0 ? part(k * long, long - last, last) : 0;

            if (near > 0) {
                if (!isCharging) {
                    isCharging = true;
                    setCharge(last);
                    rise(0);
                    setPhase("charge");
                    back?.gather(last, gemColor(gemFor(next)));
                }

                glow(near);
            }
        });
    };

    const run = async (): Promise<void> => {
        const paid: Promise<void>[] = [];
        let given = 0;
        let owed = NOTHING;
        let paidAt = Number.NEGATIVE_INFINITY;
        await show.rest(420);

        for (const [i, beat] of beats.entries()) {
            const fill = fills[i];

            if (!fill) {
                break;
            }

            const next = fill.level + 1;
            const isLast = i === beats.length - 1;
            start({ level: fill.level, into: fill.from, needs: fill.needs }, given);
            await fillUp(fill, beat, i === 0, given);
            given += fill.to - fill.from;

            change(next, beat.isBrief ? BRIEF * (beat.hold + (beats[i + 1]?.fill ?? FLASH)) : undefined);
            rise(rankOf(next));
            setPhase("up");
            owed = both(owed, levelPay(next));

            if (pay && (isLast || rankOf(next) > 0 || performance.now() - paidAt > APART)) {
                paid.push(pay(owed, isLast ? "whole" : "brief"));
                owed = NOTHING;
                paidAt = performance.now();
            }

            if (rankOf(next) > 1 && !show.isFast) {
                void show.rest(520).then(() => back?.burst(color()));
            }

            if (!isLast) {
                await show.rest(beat.hold);
            }
        }

        const left = fills[beats.length];
        const fillRest = async (): Promise<void> => {
            await show.rest(beats.length > 0 ? LEFT_AFTER : 0);
            start({ ...after.level, into: left?.from ?? after.level.into }, given);

            if (left) {
                await show.move(LEFT, (k) => {
                    const now = (left.to - left.from) * settle(k);
                    setBar({ into: left.from + now, needs: left.needs, given: given + Math.round(now) });
                });
            }
        };
        await Promise.all([...paid, fillRest(), show.rest(beats.at(-1)?.hold ?? 0)]);

        if (reached.length === 0) {
            gulp(prop, 1.06, 460);
        }

        setReady(true);
    };

    onMount(() => {
        tide = flood(sea, prop);
        const isBig = reached.some((one) => rankOf(one) > 0);
        back = aura(
            around,
            props.pi.slice(1, 400),
            prop.clientWidth / 2,
            isBig ? CIRCLES.big : CIRCLES.usual,
        );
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
            tide?.stop();
            show.stop();
        });
    });

    onResultKeys(
        ready,
        () => show.hurry(),
        () => props.onDone(),
    );

    const left = () => bar().needs - Math.round(bar().into);

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Enter, Space and Escape hurry it too, through onKey.
        <main
            class={styles.page}
            data-phase={phase()}
            data-rank={phase() === "up" && rank() > 0 ? rank() : undefined}
            data-again={props.again || undefined}
            style={{ "--gem": color() || undefined, "--charge": `${charge()}ms` }}
            onClick={() => show.hurry()}
        >
            <canvas ref={sea} class={styles.flood} />
            <Show when={whole.coins > 0}>
                <Pocket
                    ref={(bring) => {
                        pay = bring;
                    }}
                    whole={whole}
                    gem={() => prop}
                    behind={() => lift}
                    owns={owns || undefined}
                    show={show}
                    done={ready()}
                />
            </Show>
            <Show when={props.again || reached.length > 0}>
                <ShareButton
                    corner="left"
                    ready={ready()}
                    what={{ kind: "level", level: after.level.level }}
                />
            </Show>
            <div ref={content} class={styles.content}>
                <div class={styles.stage}>
                    <div class={styles.halo} />
                    <div class={styles.sky} aria-hidden="true">
                        <div ref={around} class={styles.around} />
                    </div>
                    <div ref={lift} class={styles.lift}>
                        <div ref={prop} class={styles.prop}>
                            <Gem level={level()} />
                            <span ref={light} class={styles.light}>
                                <Gem level={level()} />
                            </span>
                        </div>
                    </div>
                </div>
                <div class={styles.words}>
                    <h1 ref={title} data-stat="level">
                        Level {count(level())}
                    </h1>
                    <Show when={!props.again}>
                        <div class={styles.bar}>
                            <Bar share={bar().into / bar().needs} size="tall" pace="frame" />
                            <i ref={spent} aria-hidden="true" />
                        </div>
                        <p>
                            <b data-stat="xp">
                                +{count(bar().given)} XP{props.doubled ? ", doubled" : ""}
                            </b>
                            <span>
                                {count(left())} to level {count(aim())}
                            </span>
                        </p>
                    </Show>
                </div>
            </div>
            <Actions {...props} actions={props.again ? CLOSE : props.actions} ready={ready()} />
        </main>
    );
}
