import { type JSX, Show } from "solid-js";

import styles from "./Switch.module.scss";

interface SwitchProps {
    name: string;
    /** A line under the name. */
    text?: string;
    /** In front of the name. */
    tile?: JSX.Element;
    /** One of several rows that share a frame. */
    inRows?: boolean;
    on: boolean;
    onChange: (on: boolean) => void;
}

/** A row that is on or off. */
export function Switch(props: SwitchProps) {
    return (
        <button
            type="button"
            role="switch"
            class={styles.switch}
            data-in-rows={props.inRows || undefined}
            aria-label={props.name}
            aria-checked={props.on}
            onClick={() => props.onChange(!props.on)}
        >
            {props.tile}
            <span class={styles.words}>
                <b>{props.name}</b>
                <Show when={props.text}>
                    <small>{props.text}</small>
                </Show>
            </span>
            <i aria-hidden="true" />
        </button>
    );
}
