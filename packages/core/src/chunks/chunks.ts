import type { RunRecord } from "../run/types";

export const CHUNK_SIZE = 100;
export const DEFAULT_BREAKS: number[] = [10, 20, 30, 40, 50, 60, 70, 80, 90];
const CLEAN_PASSES_TO_MASTER = 3;

export interface DigitRange {
    from: number;
    to: number;
}

export interface GroupProgress {
    cleanStreak: number;
    mastered: boolean;
}

export interface ChunkDoc {
    breaks: number[];
    groups: GroupProgress[];
    lastPracticedAt: number | null;
}

/** Stored in the profile settings, per chunk. `sections` is a subset of `breaks`. */
export interface BreaksSetting {
    breaks: number[];
    sections: number[];
    /** When the groups last changed; earlier runs no longer count toward this chunk's mastery. */
    changedAt: number;
}

export interface GroupAttempt {
    chunk: number;
    group: number;
    clean: boolean;
}

export function chunkIndexOf(pos: number): number {
    return Math.ceil(pos / CHUNK_SIZE);
}

export function chunkRange(n: number): DigitRange {
    return { from: (n - 1) * CHUNK_SIZE + 1, to: n * CHUNK_SIZE };
}

/** Breaks are offsets inside a chunk after which a new group starts: strictly ascending integers in 1..99. */
export function validBreaks(breaks: number[]): boolean {
    return breaks.every(
        (b, i) => Number.isInteger(b) && b >= 1 && b < CHUNK_SIZE && (i === 0 || b > (breaks[i - 1] ?? 0)),
    );
}

/** A group's clean passes in a row toward mastery, out of the passes needed; group is the 0-based index. */
export function cleanPasses(doc: ChunkDoc, group: number): { passes: number; needed: number } {
    const progress = doc.groups[group];
    const passes = progress?.mastered === true ? CLEAN_PASSES_TO_MASTER : (progress?.cleanStreak ?? 0);

    return { passes: Math.min(passes, CLEAN_PASSES_TO_MASTER), needed: CLEAN_PASSES_TO_MASTER };
}

export function groupsOf(n: number, breaks: number[]): DigitRange[] {
    const { from } = chunkRange(n);
    const edges = [0, ...breaks, CHUNK_SIZE];

    return edges.slice(1).map((end, i) => ({ from: from + (edges[i] ?? 0), to: from + end - 1 }));
}

export function newChunkDoc(breaks: number[] = DEFAULT_BREAKS): ChunkDoc {
    return {
        breaks,
        groups: Array.from({ length: breaks.length + 1 }, () => ({ cleanStreak: 0, mastered: false })),
        lastPracticedAt: null,
    };
}

export function applyAttempt(p: GroupProgress, clean: boolean): GroupProgress {
    if (!clean) {
        return { cleanStreak: 0, mastered: false };
    }

    const cleanStreak = p.cleanStreak + 1;

    return { cleanStreak, mastered: cleanStreak >= CLEAN_PASSES_TO_MASTER };
}

export function chunkPercent(doc: ChunkDoc): number {
    if (doc.groups.length === 0) {
        return 0;
    }

    const mastered = doc.groups.filter((g) => g.mastered).length;

    return Math.floor((100 * mastered) / doc.groups.length);
}

function countsForMastery(run: RunRecord): boolean {
    if (run.mode === "learn" || run.mode === "practice") {
        return run.chunkTarget !== null;
    }

    return run.mode === "review";
}

/** Group passes a run produced: groups fully inside the typed range; clean when no mistake fell inside. */
export function groupAttemptsFromRun(run: RunRecord, breaksOf: (chunk: number) => number[]): GroupAttempt[] {
    if (!countsForMastery(run) || run.endPos < run.startDigit) {
        return [];
    }

    const chunks =
        run.chunkTarget !== null
            ? [run.chunkTarget]
            : Array.from(
                  { length: chunkIndexOf(run.endPos) - chunkIndexOf(run.startDigit) + 1 },
                  (_, i) => chunkIndexOf(run.startDigit) + i,
              );
    const attempts: GroupAttempt[] = [];

    for (const chunk of chunks) {
        groupsOf(chunk, breaksOf(chunk)).forEach((g, group) => {
            if (g.from < run.startDigit || g.to > run.endPos) {
                return;
            }

            const clean = !run.mistakes.some((pos) => pos >= g.from && pos <= g.to);
            attempts.push({ chunk, group, clean });
        });
    }

    return attempts;
}

/** Chunk progress derived from the runs log; a breaks change resets that chunk from its changedAt on. */
export function foldChunkProgress(
    runs: RunRecord[],
    settings: Map<number, BreaksSetting>,
): Map<number, ChunkDoc> {
    return summarizeChunkProgress(runs, settings).chunks;
}

export function summarizeChunkProgress(
    runs: RunRecord[],
    settings: Map<number, BreaksSetting>,
): { chunks: Map<number, ChunkDoc>; completed: Set<number> } {
    const breaksOf = (chunk: number) => settings.get(chunk)?.breaks ?? DEFAULT_BREAKS;
    const sorted = [...runs].sort((a, b) => a.createdAt - b.createdAt);
    const docs = new Map<number, ChunkDoc>();
    const completed = new Set<number>();

    for (const run of sorted) {
        // A legendary run tests the digits, not the groups: it only counts as practice.
        if (run.mode === "legendary" && run.chunkTarget !== null) {
            const doc = docs.get(run.chunkTarget) ?? newChunkDoc(breaksOf(run.chunkTarget));
            docs.set(run.chunkTarget, { ...doc, lastPracticedAt: run.createdAt });
            continue;
        }

        for (const attempt of groupAttemptsFromRun(run, breaksOf)) {
            if (run.createdAt < (settings.get(attempt.chunk)?.changedAt ?? 0)) {
                continue;
            }

            const doc = docs.get(attempt.chunk) ?? newChunkDoc(breaksOf(attempt.chunk));
            const groups = [...doc.groups];
            const current = groups[attempt.group] ?? { cleanStreak: 0, mastered: false };
            groups[attempt.group] = applyAttempt(current, attempt.clean);

            docs.set(attempt.chunk, { ...doc, groups, lastPracticedAt: run.createdAt });

            // Later slips can reset a group's streak. Completion stands for this layout.
            if (groups.every((g) => g.mastered)) {
                completed.add(attempt.chunk);
            }
        }
    }

    return { chunks: docs, completed };
}
