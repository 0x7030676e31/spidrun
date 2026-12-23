import { type Accessor, createEffect, createSignal, on, onCleanup } from "solid-js";

import { play, settle } from "./timeline";

const LONG = 600;

/** A number that runs to its new value instead of jumping there. */
export function counting(value: Accessor<number>): Accessor<number> {
    const [shown, setShown] = createSignal(value());

    createEffect(
        on(
            value,
            (now) => {
                const from = shown();
                const { stop } = play(
                    LONG,
                    (ms) => setShown(Math.round(from + (now - from) * settle(ms / LONG))),
                    () => {},
                );
                onCleanup(stop);
            },
            { defer: true },
        ),
    );

    return shown;
}
