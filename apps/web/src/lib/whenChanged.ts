import { type Accessor, createEffect, createMemo, on } from "solid-js";

/**
 * Runs only when the value itself is another one, never at first. A plain `on` also runs when something it was read from
 * changed and the value stayed the same, which plays an entrance again for something that was there all along.
 */
export function whenChanged<T>(value: Accessor<T>, then: (now: T, before: T | undefined) => void): void {
    createEffect(on(createMemo(value), then, { defer: true }));
}
