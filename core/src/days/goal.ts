import { isRanked, type Run } from "../account/run";
import type { DayKey } from "../util/day";

export const LEAST_GOAL = 10;

const DAYS_BACK = 30;

/** The distance one ranked run needs on `day`: half the best of the last 30 days played before it. */
export function goalOn(runs: readonly Run[], day: DayKey): number {
    const bests = new Map<DayKey, number>();

    for (const run of runs) {
        if (isRanked(run.mode) && run.day < day) {
            bests.set(run.day, Math.max(bests.get(run.day) ?? 0, run.to));
        }
    }

    const recent = [...bests.keys()].sort().slice(-DAYS_BACK);
    const best = Math.max(0, ...recent.map((key) => bests.get(key) ?? 0));

    return Math.max(LEAST_GOAL, Math.ceil(best / 2));
}

/** Each run is held to the goal it was played for, so one that arrives late can't undo a day. */
export const reachesGoal = (run: Run): boolean => run.goal !== null && run.to >= run.goal;

/** It finished a section, a chunk or a checkpoint for the first time. There is only one first time for each of them. */
export const isLessonDone = (run: Run): boolean =>
    run.bonus.length + run.learned.length + run.checkpoints.length > 0;

/** The days that count for the streak: either the goal or a lesson is enough. */
export function daysDone(runs: readonly Run[]): Set<DayKey> {
    return new Set(runs.filter((run) => reachesGoal(run) || isLessonDone(run)).map((run) => run.day));
}
