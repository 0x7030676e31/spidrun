import type { RunEvent, RunMode, RunRecord } from "./types";

export type StreakTier = 25 | 50 | 100;

export const STREAK_TIERS: readonly StreakTier[] = [25, 50, 100];
export const PACE_GLOW_RATIO = 1.25;
/** Digits per second assumed until a mode has enough runs of its own. */
export const DEFAULT_PACE = 3;
const PACE_RUNS = 10;
const PACE_MIN_RUNS = 3;

/** Correct digits typed since the last wrong one; backspacing over a mistake doesn't undo it. */
export function typingStreak(events: readonly RunEvent[]): number {
    let streak = 0;

    for (let i = events.length - 1; i >= 0; i--) {
        const type = events[i]?.type;

        if (type === "wrong") {
            break;
        }

        if (type === "correct") {
            streak++;
        }
    }

    return streak;
}

export function streakTier(streak: number): 0 | StreakTier {
    return [...STREAK_TIERS].reverse().find((tier) => streak >= tier) ?? 0;
}

/** The tier a streak reached on this step, or null when it reached none. */
export function streakCrossed(before: number, after: number): StreakTier | null {
    const tier = streakTier(after);

    return tier !== 0 && streakTier(before) !== tier ? tier : null;
}

/** Median digits per second of the last 10 runs of the mode that typed anything. */
export function usualPace(runs: readonly RunRecord[], mode: RunMode): number {
    const rates = runs
        .filter((run) => run.mode === mode && run.digits > 0 && run.durationMs > 0)
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, PACE_RUNS)
        .map((run) => run.digits / (run.durationMs / 1000))
        .sort((a, b) => a - b);

    if (rates.length < PACE_MIN_RUNS) {
        return DEFAULT_PACE;
    }

    const mid = Math.floor(rates.length / 2);

    return rates.length % 2 === 1 ? (rates[mid] ?? 0) : ((rates[mid - 1] ?? 0) + (rates[mid] ?? 0)) / 2;
}

export function paceHot(dps: number, usual: number): boolean {
    return dps >= usual * PACE_GLOW_RATIO;
}

/** How far a run from digit 1 is toward the goal, 0 to 1; null without a goal. */
export function goalFraction(reached: number, goal: number | null): number | null {
    return goal === null || goal <= 0 ? null : Math.min(1, Math.max(0, reached / goal));
}
