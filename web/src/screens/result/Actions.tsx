import type { Activity } from "@spidrun/core";
import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";

import { Button } from "../../ui/Button";
import { ShareSheet } from "../share/ShareSheet";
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
    const [sharing, setSharing] = createSignal(false);
    const shares = () => props.actions.find((action) => action.shares)?.shares;

    const press = ({ activity, shares: isShared, does }: Action): void => {
        if (isShared) {
            setSharing(true);
        } else if (does) {
            does();
        } else if (activity) {
            props.onStart(activity);
        } else {
            props.onDone();
        }
    };

    // Enter goes on, and a screen reader is taken to what changed. Without motion it is ready before it is on the page.
    createEffect(() => {
        if (props.ready) {
            const frame = requestAnimationFrame(() =>
                foot.querySelector<HTMLElement>(":scope > button")?.focus({ preventScroll: true }),
            );
            onCleanup(() => cancelAnimationFrame(frame));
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
                    This isn't saved yet. The device may be out of space.
                    <button type="button" onClick={() => props.onSaveAgain()}>
                        Save again
                    </button>
                </p>
            </Show>
            <For each={props.actions}>
                {(action, i) => (
                    <Button kind={kindAt(i(), props.actions.length)} onClick={() => press(action)}>
                        {action.label}
                    </Button>
                )}
            </For>
            <Show when={shares()}>
                {(what) => <ShareSheet open={sharing()} what={what()} onClose={() => setSharing(false)} />}
            </Show>
        </div>
    );
}
