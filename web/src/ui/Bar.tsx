import { createEffect, createSignal, Index, on, onCleanup, onMount, Show } from "solid-js";

import { isCalm } from "../lib/motion";
import { part, play, settle } from "../lib/timeline";
import { whenChanged } from "../lib/whenChanged";
import styles from "./Bar.module.scss";

/**
 * How long a bar takes to grow by something that was just earned, in ms. The styles have it too, and ease it like
 * `smooth`. A page that opens fills its bars in a shorter time of its own: that only shows where things are.
 */
export const BAR = 600;
/** How long bars take as their page opens, in ms, and how much of what they show is there from the start. */
const OPEN = 380;
const THERE = 0.65;
/** Their page can be seen by then. */
const OPEN_AFTER = 80;
/** Bars of one list begin so much after each other, in ms. */
const NEXT_BAR = 120;
/** The ones further down a list begin with this one. */
const LAST_BAR = 6;
/** One that measures something new lets go of the old in this time, in ms. */
const LET_GO = 160;

/** When the bar at `index` of a list begins to fill, for `delay`. */
export const barDelay = (index: number): number => NEXT_BAR * Math.min(index, LAST_BAR);

interface BarProps {
    /** How far it is, from 0 to 1. */
    share: number;
    class?: string;
    fillRef?: (element: HTMLElement) => void;
    /** `thin` in a card or a header, `tall` where it is the main thing. */
    size?: "thin" | "tall";
    /** What it measures. When that is something else, the bar begins again from empty instead of going back. */
    of?: string | number;
    /** By default the color of the main buttons. */
    color?: string;
    /** `quick` follows typing, `frame` is moved on every frame by whoever draws it. */
    pace?: "quick" | "frame";
    /** Already there when its page comes in, for a page that fills it later. Any other grows the last bit once. */
    still?: boolean;
    /** How much later than its page's first bar it fills the first time, in ms. */
    delay?: number;
    /** A light runs along it once, when this becomes true. */
    shines?: boolean;
}

/** How far something is. The only one there is, so that all of them look and move the same. The words next to it say it too. */
export function Bar(props: BarProps) {
    const [isIn, setIn] = createSignal(props.still === true || props.pace === "frame");
    const [isOpening, setOpening] = createSignal(!isIn());
    /** On the way to something else to measure: as full as it was until that is out of sight, and then empty. */
    const [letGo, setLetGo] = createSignal<number | null>(null);
    const whole = () => Math.min(1, Math.max(0, props.share));
    const share = () => letGo() ?? (isIn() ? 1 : THERE) * whole();
    let bar!: HTMLSpanElement;

    const beginAgain = async (before: number): Promise<void> => {
        if (isCalm()) {
            return;
        }

        setLetGo(before);
        const fades = [...bar.querySelectorAll("i")].map((fill) =>
            fill.animate({ opacity: [1, 0] }, { duration: LET_GO, easing: "ease-in", fill: "forwards" }),
        );
        await Promise.all(fades.map(({ finished }) => finished));
        setLetGo(0);
        // It has to be seen empty once.
        bar.getBoundingClientRect();

        for (const fade of fades) {
            fade.cancel();
        }

        setLetGo(null);
    };

    onMount(() => {
        // It has to be seen shorter once, or there is nothing to move from.
        bar.getBoundingClientRect();
        setIn(true);
    });
    whenChanged(
        () => props.share,
        () => setOpening(false),
    );
    createEffect(
        on([() => props.of, whole], ([now], before) => {
            if (before && before[0] !== now) {
                void beginAgain(before[1]);
            }
        }),
    );

    return (
        <span
            ref={bar}
            class={`${styles.bar} ${props.class ?? ""}`}
            data-size={props.size}
            data-pace={props.pace}
            data-opening={isOpening() || undefined}
            aria-hidden="true"
            style={{
                "--share": share(),
                "--color": props.color,
                "--later": `${OPEN_AFTER + (props.delay ?? 0)}ms`,
            }}
            data-empty={share() === 0 || undefined}
            data-let-go={letGo() !== null || undefined}
            data-shines={props.shines || undefined}
        >
            <i ref={props.fillRef} />
            <Show when={props.size !== "thin"}>
                <u>
                    <i ref={props.fillRef} />
                </u>
            </Show>
        </span>
    );
}

interface BarsProps extends Pick<BarProps, "size" | "color" | "pace" | "delay"> {
    /** How far each part is, and how long it is next to the others. */
    parts: readonly { share: number; digits: number }[];
}

/** Something that has parts: a bar for each, side by side. As its page opens they fill like one, from left to right. */
export function Bars(props: BarsProps) {
    const [open, setOpen] = createSignal(props.pace || isCalm() ? 1 : THERE);

    onMount(() => {
        if (open() < 1) {
            const after = OPEN_AFTER + (props.delay ?? 0);
            const { stop } = play(
                after + OPEN,
                (ms) => setOpen(THERE + (1 - THERE) * settle(part(ms, after, OPEN))),
                () => {},
            );
            onCleanup(stop);
        }
    });

    /** How much of a part is filled, after the ones before it. */
    const filled = (index: number): number => {
        const long = props.parts.map(({ share, digits }) => share * digits);
        const before = long.slice(0, index).reduce((sum, one) => sum + one, 0);
        const room = open() * long.reduce((sum, one) => sum + one, 0) - before;
        const { digits } = props.parts[index] ?? { digits: 1 };

        return Math.min(long[index] ?? 0, Math.max(0, room)) / digits;
    };

    return (
        <span class={styles.bars} aria-hidden="true">
            <Index each={props.parts}>
                {(one, i) => (
                    <span style={{ "flex-grow": one().digits }}>
                        <Bar
                            share={filled(i)}
                            size={props.size}
                            color={props.color}
                            pace={open() < 1 ? "frame" : props.pace}
                        />
                    </span>
                )}
            </Index>
        </span>
    );
}
