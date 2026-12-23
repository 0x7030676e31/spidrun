import { reserveAt, runsOutAt, type Session } from "@spidrun/core";
import { createEffect, createSignal, on, onCleanup, onMount } from "solid-js";

import styles from "./Reserve.module.scss";

/** How long a gained tenth takes to show. */
const GAIN_MS = 90;

interface ReserveProps {
    session: Session;
    now: () => number;
    /** Little is left. */
    low: boolean;
}

/** The time left in No Mercy. It moves by itself between keys; when it is over is not decided here. */
export function Reserve(props: ReserveProps) {
    let bar!: HTMLElement;
    let moving: Animation | undefined;
    // A page that was hidden may have missed some of the time.
    const [seen, setSeen] = createSignal(0);

    /** Slid out rather than scaled, so its end stays round. */
    const shift = (left: number | null): string => `translateX(${100 * ((left ?? 1) - 1)}%)`;

    createEffect(
        on([() => props.session, seen], ([session], before) => {
            const now = session.endedAt ?? props.now();
            const left = reserveAt(session, now);
            const out = session.endedAt === null ? runsOutAt(session) : null;
            moving?.cancel();
            bar.style.transform = shift(left);

            if (out !== null && out > now) {
                const length = out - now;
                const rest = reserveAt(session, now + GAIN_MS);

                moving = bar.animate(
                    [
                        { transform: shift(before ? reserveAt(before[0], now) : left) },
                        { transform: shift(rest), offset: Math.min(1, GAIN_MS / length) },
                        { transform: shift(0) },
                    ],
                    { duration: length, fill: "forwards" },
                );
            }
        }),
    );

    onMount(() => {
        const look = (): void => {
            setSeen((n) => n + 1);
        };

        document.addEventListener("visibilitychange", look);
        onCleanup(() => {
            document.removeEventListener("visibilitychange", look);
            moving?.cancel();
        });
    });

    return (
        <div class={styles.reserve} data-low={props.low || undefined} aria-hidden="true">
            <div>
                <i ref={bar} />
            </div>
        </div>
    );
}
