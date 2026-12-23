import type { Activity } from "@spidrun/core";
import { createEffect, For, Show } from "solid-js";

import { Button } from "../../ui/Button";
import styles from "./Actions.module.scss";
import type { Action } from "./endings";

interface ActionsProps {
    /** The first is the main one. Without an activity it puts the result away. */
    actions: readonly Action[];
    ready: boolean;
    unsaved: boolean;
    onSaveAgain: () => void;
    onStart: (activity: Activity) => void;
    onDone: () => void;
}

/** What can follow a result, at its foot. */
export function Actions(props: ActionsProps) {
    let foot!: HTMLDivElement;

    // Enter goes on, and a screen reader is taken to what changed.
    createEffect(() => {
        if (props.ready) {
            foot.querySelector<HTMLElement>(":scope > button")?.focus({ preventScroll: true });
        }
    });

    return (
        <div
            ref={foot}
            class={styles.foot}
            data-actions
            data-ready={props.ready || undefined}
            inert={!props.ready}
        >
            <Show when={props.unsaved}>
                <p role="alert">
                    This run isn't saved yet. The device may be out of space.
                    <button type="button" onClick={() => props.onSaveAgain()}>
                        Save again
                    </button>
                </p>
            </Show>
            <For each={props.actions}>
                {({ label, activity }, i) => (
                    <Button
                        kind={i() === 0 ? "main" : "quiet"}
                        onClick={() => (activity ? props.onStart(activity) : props.onDone())}
                    >
                        {label}
                    </Button>
                )}
            </For>
        </div>
    );
}
