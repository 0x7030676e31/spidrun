import type { InputStyle, RunConfig, RunRecord } from "../run/types";
import { CHUNK_SIZE, chunkRange } from "./chunks";

export const LEGENDARY_MAX_DURATION_MS = 50_000;

export type LegendaryOutcome =
    | { kind: "passed" }
    /** `at` is the place inside the chunk, 1 to 100. */
    | { kind: "wrong"; at: number }
    | { kind: "timeLimit"; digits: number }
    | { kind: "quit"; digits: number };

export function legendaryRunConfig(o: { chunk: number; inputStyle: InputStyle }): RunConfig {
    const { from, to } = chunkRange(o.chunk);

    return {
        mode: "legendary",
        inputStyle: o.inputStyle,
        startDigit: from,
        endDigit: to,
        lives: 1,
        lockoutMs: 0,
        idleTimeoutMs: null,
        maxDurationMs: LEGENDARY_MAX_DURATION_MS,
        chunkTarget: o.chunk,
    };
}

export function legendaryOutcome(r: RunRecord): LegendaryOutcome {
    if (r.mistakes.length > 0) {
        return { kind: "wrong", at: Math.min(...r.mistakes) - r.startDigit + 1 };
    }

    if (r.digits >= CHUNK_SIZE && r.durationMs <= LEGENDARY_MAX_DURATION_MS) {
        return { kind: "passed" };
    }

    if (r.durationMs >= LEGENDARY_MAX_DURATION_MS) {
        return { kind: "timeLimit", digits: r.digits };
    }

    return { kind: "quit", digits: r.digits };
}

/** Fastest passing time, in milliseconds, for each Legendary trophy. */
export function legendaryTimes(runs: readonly RunRecord[]): Map<number, number> {
    const times = new Map<number, number>();

    for (const run of runs) {
        if (run.mode === "legendary" && run.chunkTarget !== null && legendaryOutcome(run).kind === "passed") {
            const previous = times.get(run.chunkTarget);
            times.set(run.chunkTarget, Math.min(previous ?? run.durationMs, run.durationMs));
        }
    }

    return times;
}

/** Chunks with at least one passing legendary run; a pass is never taken back. */
export function legendaryChunks(runs: RunRecord[]): Set<number> {
    return new Set(legendaryTimes(runs).keys());
}
