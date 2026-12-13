import { type Accessor, createSignal, type JSX, onCleanup, onMount } from "solid-js";

import { smoothToward } from "../../lib/smooth";
import { motionAllowed } from "../Reveal/Reveal";
import styles from "./MeterBar.module.scss";

/** Per second; about 0.2 s for most of a jump. */
const SMOOTHING = 12;
const LOW = 0.25;

/** No mercy's time left. The fill glides toward the true value; the number read out is the true one. */
export default function MeterBar(p: { value: Accessor<number>; class?: string }): JSX.Element {
    const [shown, setShown] = createSignal(p.value());

    onMount(() => {
        if (!motionAllowed()) {
            return;
        }

        let frame = 0;
        let last = performance.now();
        const tick = (now: number): void => {
            setShown((current) => smoothToward(current, p.value(), SMOOTHING, (now - last) / 1000));
            last = now;
            frame = requestAnimationFrame(tick);
        };

        frame = requestAnimationFrame(tick);
        onCleanup(() => cancelAnimationFrame(frame));
    });

    const fill = (): number => (motionAllowed() ? shown() : p.value());

    return (
        <div
            class={`${styles.bar} ${p.class ?? ""}`}
            role="progressbar"
            aria-label="Time left"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(p.value() * 100)}
            data-low={p.value() < LOW ? "" : undefined}
            style={{ "--fill": String(fill()) }}
        />
    );
}
