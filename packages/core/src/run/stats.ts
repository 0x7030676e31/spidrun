import type { RunRecord, RunState } from "./types";

export interface RunStats {
    digits: number;
    durationMs: number;
    dps: number;
    accuracy: number;
}

export interface SplitRow {
    index: number;
    elapsedMs: number;
    segmentMs: number;
    deltaVsPbMs: number | null;
    gold: boolean;
}

/** Digits per second; 0 without time. */
export function dps(digits: number, durationMs: number): number {
    return durationMs > 0 ? digits / (durationMs / 1000) : 0;
}

/** Share of attempts that were right, 0 to 1; 1 without attempts. */
export function accuracy(correct: number, wrong: number): number {
    return correct + wrong > 0 ? correct / (correct + wrong) : 1;
}

export function runStats(s: RunState, now: number): RunStats {
    const durationMs = s.startedAt === null ? 0 : (s.endedAt ?? now) - s.startedAt;

    return {
        digits: s.correctCount,
        durationMs,
        dps: dps(s.correctCount, durationMs),
        accuracy: accuracy(s.correctCount, s.wrongCount),
    };
}

export function recordStats(r: RunRecord): { dps: number; accuracy: number } {
    return {
        dps: dps(r.digits, r.durationMs),
        accuracy: accuracy(r.digits, r.mistakes.length),
    };
}

function segments(splits: number[]): number[] {
    return splits.map((elapsed, i) => elapsed - (i === 0 ? 0 : (splits[i - 1] ?? 0)));
}

export function compareSplits(current: number[], pb: number[] | null, bestSegments: number[]): SplitRow[] {
    return segments(current).map((segmentMs, index) => {
        const elapsedMs = current[index] ?? 0;
        const pbElapsed = pb?.[index];
        const best = bestSegments[index];

        return {
            index,
            elapsedMs,
            segmentMs,
            deltaVsPbMs: pbElapsed === undefined ? null : elapsedMs - pbElapsed,
            gold: best === undefined || segmentMs < best,
        };
    });
}

export function updateBestSegments(best: number[], splits: number[]): number[] {
    const current = segments(splits);
    const length = Math.max(best.length, current.length);

    return Array.from({ length }, (_, i) => Math.min(best[i] ?? Infinity, current[i] ?? Infinity));
}

export function toRunRecord(
    s: RunState,
    meta: { localDay: string; threshold: number | null; challengePassed?: boolean | null },
): RunRecord {
    const startedAt = s.startedAt ?? 0;

    return {
        mode: s.config.mode,
        inputStyle: s.config.inputStyle,
        startDigit: s.config.startDigit,
        endPos: s.cursor - 1,
        digits: s.correctCount,
        livesLeft: s.livesLeft,
        durationMs: s.startedAt === null ? 0 : (s.endedAt ?? s.lastInputAt ?? startedAt) - startedAt,
        splits: s.splits.map((ms) => Math.round(ms / 10) * 10),
        mistakes: [...s.mistakes],
        chunkTarget: s.config.chunkTarget,
        threshold: meta.threshold,
        challengePassed: meta.challengePassed ?? null,
        localDay: meta.localDay,
        createdAt: startedAt,
    };
}
