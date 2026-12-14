import { countsAsRanked } from "../run/personalBest";
import type { RunRecord } from "../run/types";
import { addDays, type DayKey } from "../util/day";

export interface DaySummary {
    day: DayKey;
    bestRanked: { digits: number; livesLeft: number } | null;
    challengePassed: boolean;
    practiceDigits: number;
    done: boolean;
}

export interface StreakInfo {
    current: number;
    longest: number;
    freezes: number;
    frozenDays: DayKey[];
}

const DONE_FRACTION = 0.5;
const DAYS_PER_FREEZE = 7;
export const MAX_FREEZES = 7;
const PRACTICE_MODES = new Set(["practice", "learn", "review"]);

export function doneThreshold(referenceBest: number): number {
    return Math.max(1, Math.ceil(referenceBest * DONE_FRACTION));
}

/** A ranked run that reached its day's target. */
export function meetsTarget(run: RunRecord): boolean {
    return countsAsRanked(run.mode) && run.digits >= Math.max(1, run.threshold ?? 1);
}

export function summarizeDay(day: DayKey, runs: RunRecord[]): DaySummary {
    let bestRanked: DaySummary["bestRanked"] = null;
    let challengePassed = false;
    let practiceDigits = 0;
    let rankedDone = false;

    for (const run of runs) {
        if (run.localDay !== day) {
            continue;
        }

        if (countsAsRanked(run.mode)) {
            const livesLeft = run.livesLeft ?? 0;
            const better =
                bestRanked === null ||
                run.digits > bestRanked.digits ||
                (run.digits === bestRanked.digits && livesLeft > bestRanked.livesLeft);

            if (better) {
                bestRanked = { digits: run.digits, livesLeft };
            }

            if (meetsTarget(run)) {
                rankedDone = true;
            }
        } else if (run.mode === "challenge" && run.challengePassed === true) {
            challengePassed = true;
        } else if (PRACTICE_MODES.has(run.mode)) {
            practiceDigits += run.digits;
        }
    }

    return { day, bestRanked, challengePassed, practiceDigits, done: rankedDone || challengePassed };
}

/** `bought` lists the days a freeze was bought on, one entry per freeze; each counts from its day on. */
export function computeStreak(summaries: DaySummary[], today: DayKey, bought: DayKey[] = []): StreakInfo {
    const doneDays = new Set(summaries.filter((s) => s.done).map((s) => s.day));
    const first = summaries.map((s) => s.day).sort()[0];
    const info: StreakInfo = { current: 0, longest: 0, freezes: 0, frozenDays: [] };

    if (first === undefined) {
        return info;
    }

    let sinceEarn = 0;

    const boughtOn = new Map<DayKey, number>();

    for (const day of bought) {
        boughtOn.set(day, (boughtOn.get(day) ?? 0) + 1);
    }

    for (let day = first; day <= today; day = addDays(day, 1)) {
        info.freezes = Math.min(MAX_FREEZES, info.freezes + (boughtOn.get(day) ?? 0));

        if (doneDays.has(day)) {
            info.current += 1;
            info.longest = Math.max(info.longest, info.current);
            sinceEarn += 1;

            if (sinceEarn === DAYS_PER_FREEZE) {
                info.freezes = Math.min(MAX_FREEZES, info.freezes + 1);
                sinceEarn = 0;
            }
        } else if (day !== today) {
            if (info.current > 0 && info.freezes > 0) {
                info.freezes -= 1;
                info.frozenDays.push(day);
            } else {
                info.current = 0;
                sinceEarn = 0;
            }
        }
    }

    return info;
}

export interface CelebrationCheck {
    /** Whether today was done before this run. */
    doneBefore: boolean;
    /** The run that just finished. */
    run: RunRecord;
    today: DayKey;
    /** The last day the celebration played on this device. */
    celebrated: DayKey | null;
}

/**
 * Whether a finished run plays the streak celebration: it made today done, which extends or starts the streak,
 * and the celebration hasn't played today. Today is never freeze-kept, since freezes only cover past days.
 */
export function streakCelebration(c: CelebrationCheck): boolean {
    return !c.doneBefore && c.celebrated !== c.today && summarizeDay(c.today, [c.run]).done;
}
