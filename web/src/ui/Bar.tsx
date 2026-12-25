import { createSignal, Index, onCleanup, onMount, Show } from "solid-js";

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

interface BarProps {
    /** How far it is, from 0 to 1. */
    share: number;
    class?: string;
    fillRef?: (element: HTMLElement) => void;
    /** `thin` in a card or a header, `tall` where it is the main thing. */
    size?: "thin" | "tall";
    /** By default the color of the main buttons. */
    color?: string;
    /** `quick` follows typing, `frame` is moved on every frame by whoever draws it. */
    pace?: "quick" | "frame";
    /** Already there when its page comes in, for a page that fills it later. Any other grows the last bit once. */
    still?: boolean;
    /** How much later than its page's first bar it fills the first time, in ms. */
    delay?: number;
}

/** How far something is. The only one there is, so that all of them look and move the same. The words next to it say it too. */
export function Bar(props: BarProps) {
    const [isIn, setIn] = createSignal(props.still === true || props.pace === "frame");
    const [isOpening, setOpening] = createSignal(!isIn());
    const share = () => (isIn() ? 1 : THERE) * Math.min(1, Math.max(0, props.share));
    let bar!: HTMLSpanElement;

    onMount(() => {
        // It has to be seen shorter once, or there is nothing to move from.
        bar.getBoundingClientRect();
        setIn(true);
    });
    whenChanged(
        () => props.share,
        () => setOpening(false),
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

interface BarsProps extends Pick<BarProps, "size" | "color" | "pace"> {
    /** How far each part is, and how long it is next to the others. */
    parts: readonly { share: number; digits: number }[];
}

/** Something that has parts: a bar for each, side by side. As its page opens they fill like one, from left to right. */
export function Bars(props: BarsProps) {
    const [open, setOpen] = createSignal(props.pace || isCalm() ? 1 : THERE);

    onMount(() => {
        if (open() < 1) {
            const { stop } = play(
                OPEN_AFTER + OPEN,
                (ms) => setOpen(THERE + (1 - THERE) * settle(part(ms, OPEN_AFTER, OPEN))),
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
