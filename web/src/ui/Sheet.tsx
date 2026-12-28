import { type JSX, onMount, Show } from "solid-js";
import { Portal } from "solid-js/web";

import { linger } from "../lib/linger";
import { CloseIcon } from "./icons";
import { onKey } from "./onKey";
import { openModal } from "./openModal";
import styles from "./Sheet.module.scss";

interface SheetProps {
    title: string;
    /** A cross in the corner, for a sheet without a button that leaves it. */
    cross?: boolean;
    /** Room for two columns, where the window has it. */
    wide?: boolean;
    onClose: () => void;
    children: JSX.Element;
}

/**
 * A question from the bottom of the screen. Escape, Back and a tap beside it all mean `onClose`. It stands outside the
 * screen that asks, whose styles for its own buttons and words would reach into it.
 */
export function Sheet(props: SheetProps & { open: boolean }) {
    const sheet = linger(() => props.open || null, 170);

    return (
        <Show when={sheet.shown()}>
            <Portal>
                <Panel
                    title={props.title}
                    cross={props.cross}
                    wide={props.wide}
                    going={sheet.going()}
                    onClose={props.onClose}
                >
                    {props.children}
                </Panel>
            </Portal>
        </Show>
    );
}

function Panel(props: SheetProps & { going: boolean }) {
    let dialog!: HTMLDialogElement;

    onMount(() => openModal(dialog));

    onKey((event) => {
        if (event.key === "Escape" && !props.going) {
            event.preventDefault();
            props.onClose();
        }
    });

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Escape does the same, through onKey.
        <dialog
            ref={dialog}
            class={styles.sheet}
            data-going={props.going || undefined}
            data-wide={props.wide || undefined}
            aria-label={props.title}
            onCancel={(event) => event.preventDefault()}
            onClick={(event) => event.target === dialog && props.onClose()}
        >
            <div class={styles.panel}>
                <h2>{props.title}</h2>
                <Show when={props.cross}>
                    <button
                        type="button"
                        class={styles.cross}
                        aria-label="Close"
                        onClick={() => props.onClose()}
                    >
                        <CloseIcon />
                    </button>
                </Show>
                {props.children}
            </div>
        </dialog>
    );
}
