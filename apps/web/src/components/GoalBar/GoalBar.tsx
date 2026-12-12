import type { JSX } from "solid-js";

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
            <span class={styles.track}>
                <span class={styles.fill} style={{ width: `${p.percent}%` }} />
            </span>
        </div>
    );
}
