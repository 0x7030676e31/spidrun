import { Show } from "solid-js";

import { EyeIcon, EyeOffIcon } from "../../ui/icons";
import styles from "./RunScreen.module.scss";

/** Always at the top right, whatever is being typed. While a new group is shown it hides it instead. */
export function PeekButton(props: { hides?: boolean; disabled?: boolean; onPress: () => void }) {
    return (
        <button
            type="button"
            class={styles.peek}
            disabled={props.disabled}
            aria-label={props.hides ? "Hide the digits" : "Peek at this group"}
            onClick={(event) => {
                // Typed keys must not press it again.
                event.currentTarget.blur();
                props.onPress();
            }}
        >
            <Show when={props.hides} fallback={<EyeIcon />}>
                <EyeOffIcon />
            </Show>
        </button>
    );
}
