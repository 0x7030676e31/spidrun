import { reserveAt, runsOutAt, type Session } from "@spidrun/core";
import { createEffect, createSignal, on, onCleanup, onMount } from "solid-js";

import { isCalm } from "../../lib/motion";
import { Bar } from "../../ui/Bar";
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
    const fills: HTMLElement[] = [];
    let moving: Animation[] = [];
    // A page that was hidden may have missed some of the time.
    const [seen, setSeen] = createSignal(0);

    /** Slid out rather than scaled, so its end stays round. */
    const shift = (left: number | null): string =>
        `translateX(calc(${(left ?? 1) - 1} * (100% - 14px) - ${left === 0 ? 14 : 0}px))`;

    createEffect(
        on([() => props.session, seen], ([session], before) => {
            const now = session.endedAt ?? props.now();
            const left = reserveAt(session, now);
            const out = session.endedAt === null ? runsOutAt(session) : null;
            for (const animation of moving) {
                animation.cancel();
            }

            for (const fill of fills) {
                fill.style.transform = shift(left);
            }

            if (out !== null && out > now) {
                const length = out - now;
                const rest = reserveAt(session, now + (isCalm() ? 0 : GAIN_MS));

                moving = fills.map((fill) =>
                    fill.animate(
                        [
                            { transform: shift(before && !isCalm() ? reserveAt(before[0], now) : left) },
                            {
                                transform: shift(rest),
                                offset: Math.min(1, (isCalm() ? 0 : GAIN_MS) / length),
                            },
                            { transform: shift(0) },
                        ],
                        { duration: length, fill: "forwards" },
                    ),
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
            for (const animation of moving) {
                animation.cancel();
            }
        });
    });

    return (
        <Bar
            class={styles.reserve}
            share={1}
            pace="frame"
            color={props.low ? "#ff4d63" : "#ff9a2e"}
            fillRef={(fill) => fills.push(fill)}
        />
    );
}
