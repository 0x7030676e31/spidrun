import type { JSX } from "solid-js";

import styles from "./ProgressTrack.module.scss";

interface ProgressTrackProps {
    label: string;
    value: number;
    max: number;
}

/** A read-only measurement with the same track on every browser. */
export default function ProgressTrack(p: ProgressTrackProps): JSX.Element {
    const value = () => Math.min(p.max, Math.max(0, p.value));
    const fill = () => (p.max > 0 ? (100 * value()) / p.max : 0);

    return (
        <div
            class={styles.track}
            role="progressbar"
            aria-label={p.label}
            aria-valuemin={0}
            aria-valuemax={p.max}
            aria-valuenow={value()}
        >
            <div class={styles.fill} style={{ width: `${fill()}%` }} />
        </div>
    );
}
