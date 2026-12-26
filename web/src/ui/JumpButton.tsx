import { DownIcon } from "./icons";
import styles from "./JumpButton.module.scss";

/** Brings the player back to where they are on a long page. Null while they can see it. */
export function JumpButton(props: { away: "up" | "down" | null; onJump: () => void }) {
    return (
        <button
            type="button"
            class={styles.jump}
            data-off={props.away === null || undefined}
            data-up={props.away === "up" || undefined}
            aria-label="Go to where you are"
            onClick={() => props.onJump()}
        >
            <DownIcon />
        </button>
    );
}
