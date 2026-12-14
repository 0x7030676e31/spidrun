import type { JSX } from "solid-js";

import ProgressTrack from "../ProgressTrack/ProgressTrack";
import styles from "./GoalBar.module.scss";

interface GoalBarProps {
    label: string;
    /** 0 to 100. */
    percent: number;
}

export default function GoalBar(p: GoalBarProps): JSX.Element {
    return (
        <div class={styles.bar} data-goal-bar data-percent={p.percent}>
            <span class={styles.label}>
                {p.label}
                <span>{p.percent}%</span>
            </span>
            <ProgressTrack label={p.label} value={p.percent} max={100} />
        </div>
    );
}
