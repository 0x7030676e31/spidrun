import { type Accessor, createSignal, onCleanup } from "solid-js";

import { play, settle } from "./timeline";
import { whenChanged } from "./whenChanged";

/** A number that runs to its new value in `length` ms instead of jumping there. */
export function counting(value: Accessor<number>, length = 600): Accessor<number> {
    const [shown, setShown] = createSignal(value());

    whenChanged(value, (now) => {
        const from = shown();
        const { stop } = play(
            length,
            (ms) => setShown(Math.round(from + (now - from) * settle(ms / length))),
            () => {},
        );
        onCleanup(stop);
    });

    return shown;
}
