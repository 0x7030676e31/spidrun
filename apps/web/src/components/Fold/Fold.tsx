import { createSignal, createUniqueId, type JSX, onCleanup, type ParentProps, Show } from "solid-js";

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
/** A card whose header opens and closes its content. It starts closed and remembers its state on the device. */
export default function Fold(p: ParentProps<FoldProps>): JSX.Element {
    const [open, setOpen] = createSignal(readString(keyOf(p.id)) === "open");
    // The content stays a moment after closing, to fade out.
    const [shown, setShown] = createSignal(open());
    const contentId = createUniqueId();
    const feedback = useUiFeedback();

    let content: HTMLDivElement | undefined;

    let animation: Animation | undefined;
    onCleanup(() => animation?.cancel?.());
    const toggle = (): void => {
        const next = !open();
        const height = shown() && content ? content.getBoundingClientRect().height : 0;
        const opacity = shown() && content ? Number(getComputedStyle(content).opacity) : 0;
        animation?.cancel?.();
        animation = undefined;
        writeString(keyOf(p.id), next ? "open" : "closed");
        feedback?.toggle(next);
        setOpen(next);
        if (next) setShown(true);
        const panel = content;
        if (!panel || !motionAllowed() || !panel.animate) {
            setShown(next);
            return;
        }
        panel.style.overflow = "hidden";
        const motion = panel.animate(
            [
                { height: `${height}px`, opacity },
                { height: `${next ? panel.scrollHeight : 0}px`, opacity: next ? 1 : 0 },
            ],
            { duration: 240, easing: "cubic-bezier(.2,.8,.3,1)" },
        );
        animation = motion;
        motion.finished.then(
            () => {
                if (animation !== motion) return;
                animation = undefined;
                panel.style.overflow = "";
                if (!next) setShown(false);
            },
            () => {},
        );
    };

    return (
        <section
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
                <div id={contentId} ref={content} inert={!open()}>
                    <div class={styles.content}>{p.children}</div>
                </div>
            </Show>
        </section>
    );
}
