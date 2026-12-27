import { type Accessor, createSignal, onCleanup } from "solid-js";

import { play, smooth } from "./timeline";
import { whenChanged } from "./whenChanged";

/** The parts of one thing on their way from `from` to `to`, at `share` of it: a part grows once those before it have. */
export function partsAt(from: readonly number[], to: readonly number[], share: number): number[] {
    let left = share * to.reduce((sum, end, i) => sum + Math.max(0, end - (from[i] ?? 0)), 0);

    return to.map((end, i) => {
        const start = from[i] ?? 0;
        const grown = Math.min(Math.max(0, end - start), left);
        left -= grown;

        return end > start ? start + grown : end;
    });
}

/** How far each part of one thing is. What it gains fills up in `ms` like one bar, from the first part to the last. */
export function oneByOne(parts: Accessor<readonly number[]>, ms: number): Accessor<readonly number[]> {
    const [shown, setShown] = createSignal(parts());
    let stop = (): void => {};

    whenChanged(
        () => parts().join(),
        () => {
            const from = shown();
            const to = parts();

            stop();
            // Other parts than before have nothing to grow from.
            stop = play(
                from.length === to.length ? ms : 0,
                (now) =>
                    setShown(partsAt(from, to, ms > 0 && from.length === to.length ? smooth(now / ms) : 1)),
                () => {},
            ).stop;
        },
    );
    onCleanup(() => stop());

    return shown;
}
