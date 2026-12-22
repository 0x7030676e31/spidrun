import type { JSX } from "solid-js";

import styles from "./BackBar.module.scss";
import { BackIcon } from "./icons";
import { onKey } from "./onKey";

interface BackBarProps {
    title: string;
    onBack: () => void;
    /** A button at the right. */
    children?: JSX.Element;
}

/** The top of a screen that was opened from another one. Escape and Android's Back do the same as its arrow. */
export function BackBar(props: BackBarProps) {
    onKey((event) => {
        // A sheet in front takes its own.
        if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector("dialog[open]")) {
            event.preventDefault();
            props.onBack();
        }
    });

    return (
        <header class={styles.bar}>
            <button type="button" aria-label="Back" onClick={() => props.onBack()}>
                <BackIcon />
            </button>
            <h1>{props.title}</h1>
            {props.children}
        </header>
    );
}
