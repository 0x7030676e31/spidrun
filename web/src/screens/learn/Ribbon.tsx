import { count } from "../../lib/format";
import styles from "./Ribbon.module.scss";

/** Across the front of the chunk that holds the player's goal, a little wider than its stone, with the number on it. Gold once a run got there. */
export function Ribbon(props: { digits: number; reached: boolean }) {
    return (
        <span class={styles.ribbon} data-reached={props.reached || undefined} aria-hidden="true">
            <svg viewBox="-50 0 100 28" aria-hidden="true">
                <path
                    class={styles.end}
                    d="M-31.5 4L-46.5 6.5L-41.5 14.5L-46.5 23.5L-31.5 22ZM31.5 4L46.5 6.5L41.5 14.5L46.5 23.5L31.5 22Z"
                />
                <path class={styles.fold} d="M-37.5 19L-30.5 22.6V17ZM37.5 19L30.5 22.6V17Z" />
                <path class={styles.front} d="M-37.5 0Q0 8 37.5 0V19Q0 27 -37.5 19Z" />
            </svg>
            <b>{count(props.digits)}</b>
        </span>
    );
}
