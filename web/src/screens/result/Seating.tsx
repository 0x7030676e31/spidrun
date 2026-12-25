import { metalStyle } from "../../lib/medalLook";
import type { Show } from "../../lib/show";
import { ChunkFace } from "../learn/Node";
import { Tag } from "../learn/Tag";
import styles from "./Seating.module.scss";

/** How long each part takes, in ms. Every one of them is set off by the one before it. */
const TAKES = { tag: 200, leap: 400, fall: 170 } as const;

/** The size of the button once it is inside the rim. */
const FITS = "scale(0.886, 0.86)";

/** A chunk that waits for its perfect pass, up to where it is a learned one. */
export function Seating(props: { chunk: number; ref: (el: HTMLSpanElement) => void }) {
    return (
        <span ref={(el) => props.ref(el)} class={styles.seating} style={metalStyle("bronze")}>
            <i class={styles.seat} data-part="seat" />
            <span class={styles.hole} data-part="hole">
                <span data-part="button">
                    <ChunkFace chunk={props.chunk} state="now" />
                </span>
            </span>
            <span class={styles.over} data-part="tag">
                <Tag />
            </span>
        </span>
    );
}

/** The tag goes into the button, the button leaps, its seat opens under it, and it falls in. Ends as it hits the bottom. */
export async function takeSeat(seating: Element, show: Show): Promise<void> {
    const move = (part: string, frames: Keyframe[], duration: number, delay = 0): void => {
        if (!show.isFast) {
            seating
                .querySelector(`[data-part="${part}"]`)
                ?.animate(frames, { duration, delay, fill: "both" });
        }
    };

    move(
        "tag",
        [
            { transform: "none", easing: "cubic-bezier(0.3, 0, 0.7, 0.4)" },
            { transform: "translateY(-5px)", offset: 0.35, easing: "cubic-bezier(0.6, 0, 1, 0.7)" },
            { transform: "translateY(20px) scale(0.5, 0.4)", opacity: 1, offset: 0.95 },
            { transform: "translateY(20px) scale(0.5, 0.4)", opacity: 0 },
        ],
        TAKES.tag,
    );
    await show.rest(TAKES.tag - 20);

    move(
        "button",
        [
            { transform: "none", easing: "ease-out" },
            {
                transform: "translateY(6px) scale(1.05, 0.93)",
                offset: 0.24,
                easing: "cubic-bezier(0.2, 0.6, 0.35, 1)",
            },
            { transform: `translateY(-34px) ${FITS}` },
        ],
        TAKES.leap,
    );
    move(
        "seat",
        [
            { opacity: 0, transform: "scale(0.55)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
            { opacity: 1, transform: "scale(1.05)", offset: 0.65, easing: "ease-in-out" },
            { opacity: 1, transform: "none" },
        ],
        TAKES.leap * 0.7,
        TAKES.leap * 0.3,
    );
    await show.rest(TAKES.leap);

    // From here on the front of the rim is before the button.
    seating.toggleAttribute("data-falls", true);
    move(
        "button",
        [
            { transform: `translateY(-34px) ${FITS}`, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
            { transform: FITS },
        ],
        TAKES.fall,
    );
    await show.rest(TAKES.fall);
}
