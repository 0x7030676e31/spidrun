import { type Accessor, createEffect, createMemo, on, untrack } from "solid-js";

/**
 * Runs only when the value itself is another one, never at first. A plain `on` also runs when something it was read from
 * changed and the value stayed the same, which plays an entrance again for something that was there all along.
 */
export function whenChanged<T>(value: Accessor<T>, then: (now: T, before: T) => void): void {
    const current = createMemo(value);
    let before = untrack(current);

    createEffect(
        on(
            current,
            (now) => {
                const last = before;
                before = now;
                then(now, last);
            },
            { defer: true },
        ),
    );
}
