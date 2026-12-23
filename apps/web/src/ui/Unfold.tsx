import { createEffect, createSignal, type JSX, on, onCleanup, onMount, Show } from "solid-js";

import { linger } from "../lib/linger";
import styles from "./Unfold.module.scss";

/**
 * Something that comes and goes in the middle of a page. What is below it moves over gently. What is there from the
 * start is simply there.
 */
export function Unfold<T>(props: { when: T | null; children: (value: T) => JSX.Element }) {
    const held = linger(() => props.when, 220);
    let isStart = true;

    onMount(() => {
        isStart = false;
    });

    return (
        <Show when={held.shown() !== null}>
            <Fold open={isStart} going={held.going()}>
                {props.children(held.shown() as T)}
            </Fold>
        </Show>
    );
}

function Fold(props: { open: boolean; going: boolean; children: JSX.Element }) {
    const [open, setOpen] = createSignal(props.open);

    onMount(() => {
        const frame = requestAnimationFrame(() => setOpen(true));
        onCleanup(() => cancelAnimationFrame(frame));
    });
    createEffect(
        on(
            () => props.going,
            (going) => setOpen(!going),
            { defer: true },
        ),
    );

    return (
        <div class={styles.fold} data-open={open() || undefined}>
            <div>{props.children}</div>
        </div>
    );
}
