import { type Accessor, batch, createEffect, createSignal, on, onCleanup } from "solid-js";

import { isCalm } from "./motion";

/** Keeps the last value for `ms` after it's gone, so what shows it can leave with a motion while `going` is true. */
export function linger<T>(
    value: Accessor<T | null>,
    ms: number,
): { shown: Accessor<T | null>; going: Accessor<boolean> } {
    const [shown, setShown] = createSignal<T | null>(value());
    const [going, setGoing] = createSignal(false);

    createEffect(
        on(
            value,
            (now) => {
                if (now !== null || isCalm()) {
                    batch(() => {
                        setGoing(false);
                        setShown(() => now);
                    });
                    return;
                }

                setGoing(true);
                const timer = setTimeout(() => {
                    batch(() => {
                        setGoing(false);
                        setShown(null);
                    });
                }, ms);

                onCleanup(() => clearTimeout(timer));
            },
            { defer: true },
        ),
    );

    return { shown, going };
}
