import { createSignal, createUniqueId, type JSX, type ParentProps, Show } from "solid-js";

import { flip } from "../../lib/flip";
import { readString, writeString } from "../../lib/storage";
import { useUiFeedback } from "../../lib/uiFeedback";
import Icon from "../Icon/Icon";
import styles from "./Fold.module.scss";

interface FoldProps {
    /** Names the stored open state, so keep it stable. */
    id: string;
    title: string;
    /** One line shown in the header while the section is closed. */
    summary: JSX.Element;
    class?: string;
}

const keyOf = (id: string): string => `spidrun:fold:${id}`;

/** A card whose header opens and closes its content. It starts closed and remembers its state on the device. */
export default function Fold(p: ParentProps<FoldProps>): JSX.Element {
    const [open, setOpen] = createSignal(readString(keyOf(p.id)) === "open");
    const contentId = createUniqueId();
    const feedback = useUiFeedback();
    let section: HTMLElement | undefined;

    const toggle = (): void => {
        const next = !open();
        const update = (): void => {
            setOpen(next);
        };

        writeString(keyOf(p.id), next ? "open" : "closed");
        feedback?.toggle(next);

        if (section?.parentElement) {
            flip(section.parentElement, update);
        } else {
            update();
        }
    };

    return (
        <section
            ref={section}
            class={`${styles.fold} ${p.class ?? ""}`}
            data-fold={p.id}
            data-open={open() ? "" : undefined}
            data-flip
        >
            <h2 class={styles.heading}>
                <button
                    type="button"
                    class={styles.toggle}
                    aria-expanded={open()}
                    aria-controls={contentId}
                    onClick={toggle}
                >
                    <span class={styles.title}>{p.title}</span>
                    <Show when={!open()}>
                        <span class={styles.summary} data-fold-summary>
                            {p.summary}
                        </span>
                    </Show>
                    <Icon name="chevron-down" size={20} stroke={2.5} />
                </button>
            </h2>
            <Show when={open()}>
                <div id={contentId} class={styles.content}>
                    {p.children}
                </div>
            </Show>
        </section>
    );
}
