import { createSignal } from "solid-js";

import { ShareIcon } from "../../ui/icons";
import type { Shareable } from "./card";
import styles from "./ShareButton.module.scss";
import { ShareSheet } from "./ShareSheet";

interface ShareButtonProps {
    what: Shareable;
    /** At the top of the screen, once `ready`. */
    corner?: "left" | "right";
    ready?: boolean;
    /** On top of a color of its own. */
    bright?: boolean;
}

/** An icon that opens a picture of what it stands next to. */
export function ShareButton(props: ShareButtonProps) {
    const [isOpen, setOpen] = createSignal(false);
    const ready = () => props.ready ?? true;

    return (
        <>
            <button
                type="button"
                class={styles.share}
                data-corner={props.corner}
                data-bright={props.bright || undefined}
                data-ready={ready() || undefined}
                inert={!ready()}
                aria-label={props.what.kind === "run" ? "Challenge a friend" : "Share"}
                onClick={(event) => {
                    // The page behind it is hurried by any tap.
                    event.stopPropagation();
                    setOpen(true);
                }}
            >
                <ShareIcon />
            </button>
            <ShareSheet open={isOpen()} what={props.what} onClose={() => setOpen(false)} />
        </>
    );
}
