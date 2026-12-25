import { createSignal, Index, onMount, Show } from "solid-js";

import { whenChanged } from "../lib/whenChanged";
import styles from "./Bar.module.scss";

/**
 * How long a bar takes to grow by something that was just earned, in ms. The styles have it too, and ease it like
 * `smooth`. A page that opens fills its bars in a shorter time of its own: that only shows where things are.
 */
export const BAR = 900;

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
    /** Already there when its page comes in, for a page that fills it later. Any other fills up once, from empty. */
    still?: boolean;
    /** How much later than its page's first bar it fills the first time, in ms. */
    delay?: number;
}

/** How far something is. The only one there is, so that all of them look and move the same. The words next to it say it too. */
export function Bar(props: BarProps) {
    const [isIn, setIn] = createSignal(props.still === true || props.pace === "frame");
    const [isOpening, setOpening] = createSignal(!isIn());
    const share = () => (isIn() ? Math.min(1, Math.max(0, props.share)) : 0);
    let bar!: HTMLSpanElement;

    onMount(() => {
        // It has to be seen empty once, or there is nothing to move from.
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
                "--later": props.delay ? `${props.delay}ms` : undefined,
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

/** Something that has parts: a bar for each, side by side. */
export function Bars(props: BarsProps) {
    return (
        <span class={styles.bars} aria-hidden="true">
            <Index each={props.parts}>
                {(part) => (
                    <span style={{ "flex-grow": part().digits }}>
                        <Bar share={part().share} size={props.size} color={props.color} pace={props.pace} />
                    </span>
                )}
            </Index>
        </span>
    );
}
