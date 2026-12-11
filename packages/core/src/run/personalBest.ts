import { updateBestSegments } from "./stats";
import type { RunRecord } from "./types";

function rankedRuns(runs: RunRecord[]): RunRecord[] {
    return runs.filter((run) => run.mode === "ranked");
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
export function personalBest(runs: RunRecord[]): RunRecord | null {
    let best: RunRecord | null = null;

    for (const run of rankedRuns(runs)) {
        if (best === null || betterThan(run, best)) {
            best = run;
        }
    }

    return best;
}

export function bestSegments(runs: RunRecord[]): number[] {
    return rankedRuns(runs)
        .sort((a, b) => a.createdAt - b.createdAt)
        .reduce<number[]>((best, run) => updateBestSegments(best, run.splits), []);
}
