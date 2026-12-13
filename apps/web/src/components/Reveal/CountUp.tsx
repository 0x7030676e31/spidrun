import { createSignal, type JSX, onCleanup } from "solid-js";

import { useRevealing } from "./Reveal";

const COUNT_MS = 800;
const STEP_MS = 16;

/** Counts from 0 to the value while a reveal plays; the value itself once it's over. */
export default function CountUp(p: { value: number }): JSX.Element {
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

    return <>{shown()}</>;
}
