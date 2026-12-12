import { createEffect, createUniqueId, type JSX, onCleanup, Show } from "solid-js";
import { Portal } from "solid-js/web";

import styles from "./Modal.module.scss";

interface ModalProps {
    title: string;
    open: boolean;
    onClose(): void;
    /** Where focus goes on close when the element that opened the modal has left the page. */
    fallbackFocus?(): HTMLElement | null | undefined;
    children: JSX.Element;
}

const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])';

/** A dialog over a backdrop. Focus is trapped while open and goes back to where it was on close. */
export default function Modal(p: ModalProps): JSX.Element {
    const id = createUniqueId();
    let dialog: HTMLDivElement | undefined;

    const focusables = (): HTMLElement[] => [...(dialog?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];

    createEffect(() => {
        if (!p.open) {
            return;
        }

        const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;

        document.body.style.overflow = "hidden";
        (focusables()[0] ?? dialog)?.focus();

        onCleanup(() => {
            document.body.style.overflow = "";
            (opener?.isConnected === true ? opener : p.fallbackFocus?.())?.focus();
        });
    });

    const onKeyDown = (event: KeyboardEvent): void => {
        if (event.key === "Escape") {
            event.preventDefault();
            p.onClose();

            return;
        }

        if (event.key !== "Tab") {
            return;
        }

        const items = focusables();
        const first = items[0];
        const last = items[items.length - 1];

        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
        }
    };

    return (
        <Show when={p.open}>
            <Portal>
                <div class={styles.layer}>
                    <div
                        class={styles.backdrop}
                        data-backdrop
                        aria-hidden="true"
                        onClick={() => p.onClose()}
                    />
                    <div
                        ref={dialog}
                        class={styles.dialog}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={`${id}-title`}
                        tabIndex={-1}
                        onKeyDown={onKeyDown}
                    >
                        <h2 id={`${id}-title`} class={styles.title}>
                            {p.title}
                        </h2>
                        {p.children}
                    </div>
                </div>
            </Portal>
        </Show>
    );
}
