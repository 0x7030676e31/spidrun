import type { Run } from "../account/run";
import { addDays, type DayKey, daysBetween } from "../util/day";
import { covers, type Span, without } from "../util/span";
import { chunkOf, chunkSpan } from "./plan";

/** Days until a chunk comes back, after one flawless recall, two on different days, and so on. */
const INTERVALS = [1, 3, 7, 14, 30] as const;
/** Days without a chunk after which it is worth something to still know it. */
const LONG = 30;

/** A place that went wrong and wasn't typed right since. */
export interface Weak {
    position: number;
    /** The player looked at its group instead of missing it. It is the group's first digit then. */
    peeked: boolean;
}

/** How well a learned chunk holds. */
export interface ChunkRecall {
    chunk: number;
    /** The latest weak place in it. */
    weak: Weak | null;
    /** The last day any of it was typed from memory. */
    last: DayKey;
    /** The day it should be reviewed. */
    due: DayKey;
}

export interface Recall {
    /** Learned chunks, the ones that need it most first. */
    chunks: readonly ChunkRecall[];
    /** Weak places anywhere in pi, the latest first. */
    weak: readonly Weak[];
    /** Finished reviews of chunks that were due. */
    reviews: number;
    /** The day of the latest of those. */
    reviewed: DayKey | null;
    /** Different chunks typed whole without a mistake after a month or more without any digit of them. */
    kept: number;
}

/** Whether a run is a review that got through all of the chunk. */
export const isReviewOf = ({ mode, earned, aided }: Run, chunk: number): boolean =>
    mode === "review" && without(chunkSpan(chunk), [...earned, ...aided]).length === 0;

export function dueOn({ due }: ChunkRecall, day: DayKey): boolean {
    return due <= day;
}

/** What to review next: the first that is due, or the one that needs it most when nothing is. */
export function nextReview({ chunks }: Recall, day: DayKey): ChunkRecall | undefined {
    return chunks.find((one) => dueOn(one, day)) ?? chunks[0];
}

/** What is due, or null. The first one of a day comes before anything new, and the others wait next to it. */
export function reviewDue(recall: Recall, day: DayKey): { chunk: ChunkRecall; isFirst: boolean } | null {
    const next = nextReview(recall, day);

    return next && dueOn(next, day) ? { chunk: next, isFirst: recall.reviewed !== day } : null;
}

const overlaps = ([from, to]: Span, [a, b]: Span): boolean => from <= b && a <= to;

function chunksIn(spans: readonly Span[]): number[] {
    const chunks = new Set<number>();

    for (const [from, to] of spans) {
        for (let chunk = chunkOf(from); chunk <= chunkOf(to); chunk++) {
            chunks.add(chunk);
        }
    }

    return [...chunks];
}

/** Worked out from the runs, like everything else. */
export function recallOf(runs: readonly Run[]): Recall {
    /** Positions in the order they last went wrong. */
    const weak = new Map<number, Weak>();
    const known = new Map<number, { last: DayKey; due: DayKey; level: number; raised: DayKey | null }>();
    const kept = new Set<number>();
    let reviews = 0;
    let reviewed: DayKey | null = null;

    const spoil = (position: number, peeked: boolean): void => {
        weak.delete(position);
        weak.set(position, { position, peeked });
    };

    for (const run of [...runs].sort((a, b) => a.at - b.at)) {
        const wrong = [...run.slips.map((pos): Span => [pos, pos]), ...run.aided];
        const tomorrow = addDays(run.day, 1);

        for (const position of run.slips) {
            spoil(position, false);
        }

        for (const [from] of run.aided) {
            spoil(from, true);
        }

        for (const position of [...weak.keys()]) {
            if (run.clean.some((span) => covers(span, [position, position]))) {
                weak.delete(position);
            }
        }

        for (const chunk of run.learned) {
            known.set(chunk, { last: run.day, due: tomorrow, level: 0, raised: null });
        }

        for (const chunk of chunksIn([...run.earned, ...wrong])) {
            const at = known.get(chunk);
            const span = chunkSpan(chunk);

            if (!at) {
                continue;
            }

            if (at.due <= run.day && isReviewOf(run, chunk)) {
                reviews++;
                reviewed = run.day;
            }

            const isClean = run.clean.some((one) => covers(one, span));

            if (isClean && daysBetween(at.last, run.day) >= LONG) {
                kept.add(chunk);
            }

            at.last = run.day;

            if (wrong.some((one) => overlaps(one, span))) {
                at.level = 0;
                at.due = tomorrow;
            } else if (at.raised !== run.day && isClean) {
                at.level = Math.min(at.level + 1, INTERVALS.length);
                at.due = addDays(run.day, INTERVALS[at.level - 1] ?? 1);
                at.raised = run.day;
            }
        }
    }

    const latest = [...weak.values()].reverse();
    const weakIn = new Map<number, Weak>();

    for (const place of latest) {
        const chunk = chunkOf(place.position);

        if (!weakIn.has(chunk)) {
            weakIn.set(chunk, place);
        }
    }

    const chunks = [...known]
        .map(([chunk, { last, due }]): ChunkRecall => ({ chunk, weak: weakIn.get(chunk) ?? null, last, due }))
        .sort(
            (a, b) =>
                Number(b.weak !== null) - Number(a.weak !== null) ||
                a.due.localeCompare(b.due) ||
                a.last.localeCompare(b.last) ||
                a.chunk - b.chunk,
        );

    return { chunks, weak: latest, reviews, reviewed, kept: kept.size };
}
