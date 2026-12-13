import type { JSX } from "solid-js";

import Modal from "../Modal/Modal";
import styles from "./QuitConfirm.module.scss";

interface QuitConfirmProps {
    open: boolean;
    title: string;
    detail: string;
    /** The label of the button that ends it. */
    end: string;
    onKeep(): void;
    onEnd(): void;
}

/** Asks before a run or lesson is left; Keep going is first, so Enter or a stray tap keeps it. */
export default function QuitConfirm(p: QuitConfirmProps): JSX.Element {
    return (
        <Modal title={p.title} open={p.open} onClose={p.onKeep}>
            <div class={styles.body}>
                <p class={styles.detail}>{p.detail}</p>
                <div class={styles.actions}>
                    <button type="button" data-variant="primary" onClick={p.onKeep}>
                        Keep going
                    </button>
                    <button type="button" class={styles.end} onClick={p.onEnd}>
                        {p.end}
                    </button>
                </div>
            </div>
        </Modal>
    );
}
