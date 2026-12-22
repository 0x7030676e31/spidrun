import { type JSX, onMount } from "solid-js";

import styles from "./KeypadPanel.module.scss";

interface KeypadPanelProps {
    going: boolean;
    /** Waits until the last digit was seen. */
    late?: boolean;
    /** A heading, maybe a line of text, and buttons with the main one first. */
    children: JSX.Element;
}

/** Takes the keypad's place when there is something to choose. */
export function KeypadPanel(props: KeypadPanelProps) {
    let panel!: HTMLDivElement;

    onMount(() => panel.querySelector("button")?.focus({ preventScroll: true }));

    return (
        <div
            ref={panel}
            class={styles.panel}
            role="alert"
            data-late={props.late || undefined}
            data-going={props.going || undefined}
            inert={props.going}
        >
            {props.children}
        </div>
    );
}
