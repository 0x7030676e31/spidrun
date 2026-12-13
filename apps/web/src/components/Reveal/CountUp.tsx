import { type MilestoneTier, tiersPassed } from "@spidrun/core";
import { createEffect, createSignal, type JSX, on, onCleanup, Show } from "solid-js";

import { useRevealing } from "./Reveal";
import styles from "./Reveal.module.scss";

const COUNT_MS = 800;
const STEP_MS = 16;

interface CountUpProps {
    value: number;
    /** Colour the count by the highest milestone tier it has passed. */
    tiers?: boolean;
    /** Called as the count passes each tier while it plays. */
    onTier?(tier: MilestoneTier): void;
}

/** Counts from 0 to the value while a reveal plays; the value itself once it's over. */
export default function CountUp(p: CountUpProps): JSX.Element {
    const revealing = useRevealing();
    const [elapsed, setElapsed] = createSignal(0);

    if (revealing()) {
        const timer = window.setInterval(() => {
            setElapsed((ms) => ms + STEP_MS);

            if (elapsed() >= COUNT_MS) {
                window.clearInterval(timer);
            }
        }, STEP_MS);

        onCleanup(() => window.clearInterval(timer));
    }

    const shown = (): number => {
        if (!revealing()) {
            return p.value;
        }

        const t = Math.min(1, elapsed() / COUNT_MS);

        // Ease out, so the last digits tick in slowly.
        return Math.round(p.value * (1 - (1 - t) ** 3));
    };

    const tier = (): MilestoneTier | undefined => tiersPassed(shown()).at(-1);

    createEffect(
        on(tier, (now, before) => {
            if (now !== undefined && now !== before && revealing()) {
                p.onTier?.(now);
            }
        }),
    );

    return (
        <Show when={p.tiers} fallback={shown()}>
            <span class={styles.count} data-tier={tier()}>
                {shown()}
            </span>
        </Show>
    );
}
