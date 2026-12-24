import type { Activity } from "@spidrun/core";
import { createEffect, createSignal, For, Show } from "solid-js";

import { Button } from "../../ui/Button";
import { SendSheet } from "../dare/SendSheet";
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

/** The last of three is the way out. */
const kindAt = (i: number, many: number): "main" | "second" | "quiet" =>
    i === 0 ? "main" : i < many - 1 ? "second" : "quiet";

/** What can follow a result, at its foot. */
export function Actions(props: ActionsProps) {
    let foot!: HTMLDivElement;
    const [sending, setSending] = createSignal(false);
    const sends = () => props.actions.find((action) => action.sends)?.sends;

    const press = ({ activity, sends: isSent }: Action): void => {
        if (isSent) {
            setSending(true);
        } else if (activity) {
            props.onStart(activity);
        } else {
            props.onDone();
        }
    };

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
                {(action, i) => (
                    <Button
                        kind={kindAt(i(), props.actions.length)}
                        aria-label={action.face ? action.label : undefined}
                        onClick={() => press(action)}
                    >
                        {action.face?.() ?? action.label}
                    </Button>
                )}
            </For>
            <Show when={sends()}>
                {(run) => <SendSheet open={sending()} run={run()} onClose={() => setSending(false)} />}
            </Show>
        </div>
    );
}
