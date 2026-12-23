import { createSignal, Show } from "solid-js";

import { input } from "../../lib/settings";
import { INPUT_NAMES, KeyboardOver } from "./Keyboard";
import styles from "./PadLine.module.scss";

/** Under a Start button: how digits will be typed, and the way to change it. `fixed` is for No Mercy. */
export function PadLine(props: { fixed?: boolean }) {
    const [open, setOpen] = createSignal(false);

    return (
        <>
            <button type="button" class={styles.line} disabled={props.fixed} onClick={() => setOpen(true)}>
                <Show when={!props.fixed} fallback="Classic keypad only">
                    {INPUT_NAMES[input()]} keypad · <b>Change</b>
                </Show>
            </button>
            <Show when={open()}>
                <KeyboardOver onBack={() => setOpen(false)} />
            </Show>
        </>
    );
}
