import { updateBestSegments } from "./stats";
import type { RunMode, RunRecord } from "./types";

export type RankedMode = "ranked" | "noMercy";

/** Both ways to play Ranked count for the day's target and the ranked quests. */
export function countsAsRanked(mode: RunMode): mode is RankedMode {
    return mode === "ranked" || mode === "noMercy";
}

function rankedRuns(runs: RunRecord[], mode: RankedMode): RunRecord[] {
    return runs.filter((run) => run.mode === mode);
}

function betterThan(a: RunRecord, b: RunRecord): boolean {
    if (a.digits !== b.digits) {
        return a.digits > b.digits;
    }

    if ((a.livesLeft ?? 0) !== (b.livesLeft ?? 0)) {
        return (a.livesLeft ?? 0) > (b.livesLeft ?? 0);
    }

    return a.createdAt < b.createdAt;
}

/** Most digits, then most lives left, then the earliest run. */
export function personalBest(runs: RunRecord[], mode: RankedMode = "ranked"): RunRecord | null {
    let best: RunRecord | null = null;

    for (const run of rankedRuns(runs, mode)) {
        if (best === null || betterThan(run, best)) {
            best = run;
        }
    }

    return best;
}

/** Whether a finished ranked run beats the best that stood before it; a run with no digits never does. */
export function isNewBest(record: RunRecord, bestBefore: RunRecord | null): boolean {
    return record.digits > 0 && (bestBefore === null || betterThan(record, bestBefore));
}

export function bestSegments(runs: RunRecord[], mode: RankedMode = "ranked"): number[] {
    return rankedRuns(runs, mode)
        .sort((a, b) => a.createdAt - b.createdAt)
        .reduce<number[]>((best, run) => updateBestSegments(best, run.splits), []);
}
