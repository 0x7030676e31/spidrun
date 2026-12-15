import type { RunRecord } from "../run/types";
import type { DayKey } from "../util/day";
import { dailyRates } from "./history";

export interface DayDetail {
    pace: number | null;
    accuracy: number | null;
    day: DayKey;
    bestRanked: number | null;
    bestNoMercy: number | null;
    runs: number;
    /** Lessons left out, as in digits typed. */
    digits: number;
    timeMs: number;
    challengePassed: boolean;
}

export function dayDetail(runs: readonly RunRecord[], day: DayKey): DayDetail {
    const detail: DayDetail = {
        day,
        ...dailyRates(runs, day),
        bestRanked: null,
        bestNoMercy: null,
        runs: 0,
        digits: 0,
        timeMs: 0,
        challengePassed: false,
    };

    for (const run of runs) {
        if (run.localDay !== day) {
            continue;
        }

        detail.runs += 1;
        detail.timeMs += run.durationMs;
        detail.digits += run.mode === "lesson" ? 0 : run.digits;

        if (run.mode === "ranked") {
            detail.bestRanked = Math.max(detail.bestRanked ?? 0, run.digits);
        } else if (run.mode === "noMercy") {
            detail.bestNoMercy = Math.max(detail.bestNoMercy ?? 0, run.digits);
        } else if (run.mode === "challenge" && run.challengePassed === true) {
            detail.challengePassed = true;
        }
    }

    return detail;
}
