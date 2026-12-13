import {
    goalFraction,
    type MilestoneTier,
    noMercyMultiplier,
    paceHot,
    RANKED_LIVES,
    type RunState,
    runStats,
    streakTier,
    type TimerMode,
    typingStreak,
} from "@spidrun/core";
import { type Accessor, createMemo, For, type JSX, Show } from "solid-js";

import { formatClock, formatDelta } from "../../lib/format";
import Icon from "../Icon/Icon";
import styles from "./RunHud.module.scss";

interface RunHudProps {
    state: RunState;
    now: Accessor<number>;
    timer: TimerMode;
    pbSplits: number[] | null;
    goal: number | null;
    /** The player's usual digits per second in this mode; the pace glows well above it. */
    usualPace?: number | null;
    /** Show a bar toward the goal; only for runs from digit 1. */
    goalProgress?: boolean;
}

const MILESTONE_FLASH_MS = 1000;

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

function lastBigMilestone(state: RunState): { tier: MilestoneTier; t: number } | null {
    for (let i = state.events.length - 1; i >= 0; i--) {
        const event = state.events[i];

        if (event?.type === "milestone" && (event.tier === 500 || event.tier === 1000)) {
            return event;
        }
    }

    return null;
}

export default function RunHud(p: RunHudProps): JSX.Element {
    const stats = createMemo(() => runStats(p.state, p.now()));
    const flashTier = (): MilestoneTier | undefined => {
        const milestone = lastBigMilestone(p.state);

        return milestone !== null && p.now() - milestone.t < MILESTONE_FLASH_MS ? milestone.tier : undefined;
    };
    const streak = (): number => streakTier(typingStreak(p.state.events));
    const hot = (): boolean => p.usualPace != null && paceHot(stats().dps, p.usualPace);
    const reached = (): number => p.state.cursor - 1;
    const fraction = (): number | null => (p.goalProgress === true ? goalFraction(reached(), p.goal) : null);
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
                <span class={styles.stats}>
                    <span class={styles.stat}>
                        <Icon name="timer" size={15} stroke={2.25} />
                        <span data-time>{formatClock(stats().durationMs)}</span>
                    </span>
                    <span class={styles.stat}>
                        <Icon name="zap" size={15} stroke={2.25} />
                        <span class={styles.dps} data-dps data-pace-hot={hot() ? "" : undefined}>
                            {stats().dps.toFixed(1)}/s
                        </span>
                    </span>
                </span>
            </Show>
            <span
                class={styles.count}
                data-count
                data-milestone={flashTier()}
                data-streak={streak() > 0 ? streak() : undefined}
            >
                {stats().digits}
            </span>
            <Show when={p.state.config.meter === true}>
                <span class={styles.multiplier} data-multiplier>
                    ×{noMercyMultiplier(p.state.correctCount)}
                </span>
            </Show>
            <Show when={p.state.livesLeft !== null && p.state.config.meter !== true}>
                <span class={styles.lives}>
                    <For each={lifeSlots()}>
                        {(slot) => (
                            <span
                                class={styles.life}
                                data-life={slot < (p.state.livesLeft ?? 0) ? "full" : "spent"}
                            >
                                <Icon
                                    name="heart"
                                    size={22}
                                    stroke={2.25}
                                    fill={slot < (p.state.livesLeft ?? 0)}
                                />
                            </span>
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
            <Show when={fraction() !== null}>
                <div
                    class={styles.goalBar}
                    data-goal-progress
                    role="progressbar"
                    aria-label="Goal"
                    aria-valuemin={0}
                    aria-valuemax={p.goal ?? 0}
                    aria-valuenow={Math.min(reached(), p.goal ?? 0)}
                    style={{ "--fill": String(fraction() ?? 0) }}
                />
            </Show>
            <Show when={p.goal !== null && p.state.correctCount >= p.goal}>
                <span class={styles.goal} data-goal-reached>
                    Goal reached
                </span>
            </Show>
        </div>
    );
}
