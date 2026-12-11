import { RANKED_LIVES, type RunState, runStats, type TimerMode } from "@spidrun/core";
import { type Accessor, createMemo, For, type JSX, Show } from "solid-js";

import { formatClock, formatDelta } from "../../lib/format";
import styles from "./RunHud.module.scss";

interface RunHudProps {
    state: RunState;
    now: Accessor<number>;
    timer: TimerMode;
    pbSplits: number[] | null;
    goal: number | null;
}

/** Heat steps at 1, 2 and 3 digits per second. */
export function heatLevel(dps: number): 0 | 1 | 2 | 3 {
    if (dps >= 3) {
        return 3;
    }

    if (dps >= 2) {
        return 2;
    }

    return dps >= 1 ? 1 : 0;
}

export default function RunHud(p: RunHudProps): JSX.Element {
    const stats = createMemo(() => runStats(p.state, p.now()));
    const showTime = (): boolean => p.timer === "live" || p.state.endedAt !== null;
    const lifeSlots = (): number[] => {
        const total = p.state.config.lives ?? RANKED_LIVES;

        return Array.from({ length: total }, (_, i) => i);
    };

    const splitDelta = (): number | null => {
        const index = p.state.splits.length - 1;
        const split = p.state.splits[index];
        const pb = p.pbSplits?.[index];

        return split === undefined || pb === undefined ? null : split - pb;
    };

    return (
        <div class={styles.hud} data-heat={heatLevel(stats().dps)}>
            <Show when={showTime()}>
                <span class={styles.time} data-time>
                    {formatClock(stats().durationMs)}
                </span>
            </Show>
            <span class={styles.count} data-count>
                {stats().digits}
            </span>
            <Show when={p.state.livesLeft !== null}>
                <span class={styles.lives}>
                    <For each={lifeSlots()}>
                        {(slot) => (
                            <span
                                class={styles.pip}
                                data-pip={slot < (p.state.livesLeft ?? 0) ? "full" : "spent"}
                            />
                        )}
                    </For>
                </span>
            </Show>
            <Show when={splitDelta()}>
                {(delta) => (
                    <span class={styles.delta} data-split-delta={delta() > 0 ? "behind" : "ahead"}>
                        {formatDelta(delta())}
                    </span>
                )}
            </Show>
            <Show when={p.goal !== null && p.state.correctCount >= p.goal}>
                <span class={styles.goal} data-goal-reached>
                    Goal reached
                </span>
            </Show>
        </div>
    );
}
