import { isRanked, type Run } from "../account/run";
import { addDays, type DayKey } from "../util/day";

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
export function daysDone(runs: readonly Run[]): Set<DayKey> {
    return new Set(runs.filter((run) => run.goal !== null && run.to >= run.goal).map((run) => run.day));
}

/** Days in a row up to today. Today only adds to it; it isn't lost until the day is over. */
export function streakOn(done: ReadonlySet<DayKey>, today: DayKey): number {
    let day = done.has(today) ? today : addDays(today, -1);
    let days = 0;

    while (done.has(day)) {
        days++;
        day = addDays(day, -1);
    }

    return days;
}

/** The most days in a row there ever were. */
export function longestIn(done: ReadonlySet<DayKey>): number {
    let longest = 0;
    let days = 0;
    let last: DayKey | null = null;

    for (const day of [...done].sort()) {
        days = last !== null && addDays(last, 1) === day ? days + 1 : 1;
        longest = Math.max(longest, days);
        last = day;
    }

    return longest;
}
