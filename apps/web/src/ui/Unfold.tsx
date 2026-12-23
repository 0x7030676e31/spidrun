import { type Accessor, createSignal, For, type JSX, onCleanup, onMount, Show } from "solid-js";

import { linger } from "../lib/linger";
import { isCalm } from "../lib/motion";
import { whenChanged } from "../lib/whenChanged";
import styles from "./Unfold.module.scss";

const FOLD_MS = 220;

/**
 * Something that comes and goes in the middle of a page. What is below it moves over gently. What is there from the
 * start is simply there. Its value can change without anything being made anew.
 */
export function Unfold<T>(props: { when: T | null; children: (value: Accessor<T>) => JSX.Element }) {
    const held = linger(() => props.when, FOLD_MS);
    let isStart = true;

    onMount(() => {
        isStart = false;
    });

    return (
        <Show when={held.shown() !== null}>
            <Fold open={isStart} going={held.going()}>
                {props.children(() => held.shown() as T)}
            </Fold>
        </Show>
    );
}

/** For one thing taking the place of another: the old one folds away while the new one unfolds under it. */
export function Swap<T>(props: { value: T | null; children: (value: T) => JSX.Element }) {
    const [all, setAll] = createSignal(props.value === null ? [] : [props.value]);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isStart = true;

    onMount(() => {
        isStart = false;
    });
    onCleanup(() => clearTimeout(timer));

    whenChanged(
        () => props.value,
        (now) => {
            const next = now === null ? [] : [now];

            clearTimeout(timer);
            setAll((before) => [...before, ...next.filter((one) => !before.includes(one))]);
            timer = setTimeout(() => setAll(next), isCalm() ? 0 : FOLD_MS);
        },
    );

    return (
        <For each={all()}>
            {(value) => (
                <Fold open={isStart} going={props.value !== value}>
                    {props.children(value)}
                </Fold>
            )}
        </For>
    );
}

function Fold(props: { open: boolean; going: boolean; children: JSX.Element }) {
    const [open, setOpen] = createSignal(props.open);

    onMount(() => {
        const frame = requestAnimationFrame(() => setOpen(true));
        onCleanup(() => cancelAnimationFrame(frame));
    });
    whenChanged(
        () => props.going,
        (going) => setOpen(!going),
    );

    return (
        <div class={styles.fold} data-open={open() || undefined} inert={props.going}>
            <div>{props.children}</div>
        </div>
    );
}
