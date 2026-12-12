import { CHUNK_SIZE, type ChunkDoc, chunkPercent } from "./chunks";

export interface GoalProgress {
    bestPct: number;
    chunksPct: number;
    remaining: number;
}

export function goalProgress(best: number, goal: number, chunks: Map<number, ChunkDoc>): GoalProgress {
    if (goal <= 0) {
        return { bestPct: 0, chunksPct: 0, remaining: 0 };
    }

    const needed = Math.ceil(goal / CHUNK_SIZE);
    let mastered = 0;

    for (let n = 1; n <= needed; n++) {
        const doc = chunks.get(n);

        if (doc !== undefined && chunkPercent(doc) === 100) {
            mastered += 1;
        }
    }

    return {
        bestPct: Math.floor(Math.min(100, (100 * best) / goal)),
        chunksPct: Math.floor((100 * mastered) / needed),
        remaining: Math.max(0, goal - best),
    };
}

export function masteredChunks(chunks: Map<number, ChunkDoc>): number {
    let count = 0;

    for (const doc of chunks.values()) {
        if (chunkPercent(doc) === 100) {
            count += 1;
        }
    }

    return count;
}
