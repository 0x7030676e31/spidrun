import type { RunRecord } from "../run/types";
import { type ChunkDoc, chunkIndexOf, chunkPercent } from "./chunks";

export type ReviewStrategy = "stale" | "errors" | "mixed";

export interface ReviewOptions {
    candidates: number[];
    chunks: Map<number, ChunkDoc>;
    errors: Map<number, number>;
    strategy: ReviewStrategy;
    count: number;
}

const DAY_MS = 86_400_000;
const DEFAULT_HALF_LIFE_DAYS = 14;

/** Mistakes per chunk from all runs (ranked included), each weighted 0.5^(age / half-life). */
export function errorWeights(
    runs: RunRecord[],
    now: number,
    halfLifeDays = DEFAULT_HALF_LIFE_DAYS,
): Map<number, number> {
    const weights = new Map<number, number>();

    for (const run of runs) {
        // A lesson's slips are made with the answer just shown, so they say little about recall.
        if (run.mode === "lesson") {
            continue;
        }

        const weight = 0.5 ** ((now - run.createdAt) / DAY_MS / halfLifeDays);

        for (const pos of run.mistakes) {
            const chunk = chunkIndexOf(pos);
            weights.set(chunk, (weights.get(chunk) ?? 0) + weight);
        }
    }

    return weights;
}

/** Never-practiced chunks first (in candidate order), then the oldest lastPracticedAt. */
function byStaleness(candidates: number[], chunks: Map<number, ChunkDoc>): number[] {
    const last = (n: number) => chunks.get(n)?.lastPracticedAt ?? -Infinity;

    return [...candidates].sort((a, b) => last(a) - last(b));
}

function byErrors(candidates: number[], errors: Map<number, number>): number[] {
    return candidates
        .filter((n) => (errors.get(n) ?? 0) > 0)
        .sort((a, b) => (errors.get(b) ?? 0) - (errors.get(a) ?? 0));
}

function isMastered(n: number, chunks: Map<number, ChunkDoc>): boolean {
    const doc = chunks.get(n);

    return doc !== undefined && chunkPercent(doc) === 100;
}

export function pickReviewChunks(o: ReviewOptions): number[] {
    const stale = byStaleness(o.candidates, o.chunks);
    const errors = byErrors(o.candidates, o.errors);

    if (o.strategy === "stale") {
        return stale.slice(0, o.count);
    }

    if (o.strategy === "errors") {
        return errors.slice(0, o.count);
    }

    const unmasteredStale = stale.filter((n) => !isMastered(n, o.chunks));
    const masteredStale = stale.filter((n) => isMastered(n, o.chunks));
    const picked: number[] = [];
    const add = (n: number | undefined) => {
        if (n !== undefined && !picked.includes(n) && picked.length < o.count) {
            picked.push(n);
        }
    };

    for (let i = 0; i < Math.max(unmasteredStale.length, errors.length); i++) {
        add(unmasteredStale[i]);
        add(errors[i]);
    }

    for (const n of masteredStale) {
        add(n);
    }

    return picked;
}
