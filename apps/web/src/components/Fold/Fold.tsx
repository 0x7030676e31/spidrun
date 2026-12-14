import { createSignal, createUniqueId, type JSX, type ParentProps, Show } from "solid-js";

import { flip } from "../../lib/flip";
import { readString, writeString } from "../../lib/storage";
import { useUiFeedback } from "../../lib/uiFeedback";
import Icon from "../Icon/Icon";
import { motionAllowed } from "../Reveal/Reveal";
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
const FADE_OUT: Keyframe[] = [{ opacity: 1 }, { opacity: 0, transform: "translateY(-6px)" }];
// Matches --ease in tokens.scss.
const FADE_OUT_TIMING: KeyframeAnimationOptions = {
    duration: 140,
    easing: "cubic-bezier(0.2, 0.8, 0.3, 1)",
    fill: "forwards",
};

/** A card whose header opens and closes its content. It starts closed and remembers its state on the device. */
export default function Fold(p: ParentProps<FoldProps>): JSX.Element {
    const [open, setOpen] = createSignal(readString(keyOf(p.id)) === "open");
    // The content stays a moment after closing, to fade out.
    const [shown, setShown] = createSignal(open());
    const contentId = createUniqueId();
    const feedback = useUiFeedback();
    let section: HTMLElement | undefined;
    let content: HTMLDivElement | undefined;

    const relayout = (update: () => void): void => {
        if (section?.parentElement) {
            flip(section.parentElement, update);
        } else {
            update();
        }
    };

    const toggle = (): void => {
        const next = !open();

        writeString(keyOf(p.id), next ? "open" : "closed");
        feedback?.toggle(next);

        if (next) {
            relayout(() => {
                setOpen(true);
                setShown(true);
            });
            return;
        }

        setOpen(false);

        const fading = motionAllowed() ? content?.animate?.(FADE_OUT, FADE_OUT_TIMING) : undefined;
        const hide = (): void => {
            // Opened again while fading out: keep the content.
            if (!open()) {
                relayout(() => setShown(false));
            }
        };

        if (fading === undefined) {
            hide();
        } else {
            fading.finished.then(hide, hide);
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
                    aria-controls={shown() ? contentId : undefined}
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
            <Show when={shown()}>
                <div id={contentId} class={styles.content} ref={content}>
                    {p.children}
                </div>
            </Show>
        </section>
    );
}
