import { type JSX, onMount } from "solid-js";

import { onKey } from "./onKey";
import styles from "./Sheet.module.scss";

/** A question from the bottom of the screen. Escape, Back and a tap beside it all mean `onClose`. */
export function Sheet(props: { title: string; onClose: () => void; children: JSX.Element }) {
    let dialog!: HTMLDialogElement;

    onMount(() => dialog.showModal());

    onKey((event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            props.onClose();
        }
    });

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Escape does the same, through onKey.
        <dialog
            ref={dialog}
            class={styles.sheet}
            aria-label={props.title}
            onCancel={(event) => event.preventDefault()}
            onClick={(event) => event.target === dialog && props.onClose()}
        >
            <div class={styles.panel}>
                <h2>{props.title}</h2>
                {props.children}
            </div>
        </dialog>
    );
}
