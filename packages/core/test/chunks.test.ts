import { describe, expect, test } from "vitest";

import {
    applyAttempt,
    type ChunkDoc,
    chunkIndexOf,
    chunkPercent,
    chunkRange,
    cleanPasses,
    DEFAULT_BREAKS,
    foldChunkProgress,
    groupAttemptsFromRun,
    groupsOf,
    newChunkDoc,
    summarizeChunkProgress,
    validBreaks,
} from "../src/chunks/chunks";
import { goalProgress, masteredChunks } from "../src/chunks/goal";
import { sectionForGroup } from "../src/chunks/layout";
import { errorWeights, pickReviewChunks } from "../src/chunks/review";
import type { RunRecord } from "../src/run/types";

const DAY = 86_400_000;
const defaults = () => DEFAULT_BREAKS;

function run(overrides: Partial<RunRecord>): RunRecord {
    return {
        mode: "practice",
        inputStyle: "classic",
        startDigit: 1,
        endPos: 100,
        digits: 100,
        livesLeft: null,
        durationMs: 1000,
        splits: [],
        mistakes: [],
        chunkTarget: 1,
        threshold: null,
        challengePassed: null,
        localDay: "2026-12-11",
        createdAt: 0,
        ...overrides,
    };
}

function masteredDoc(): ChunkDoc {
    const doc = newChunkDoc();

    return { ...doc, groups: doc.groups.map(() => ({ cleanStreak: 3, mastered: true })) };
}

test("a completed chunk stays complete after a slip, until its groups change", () => {
    const clean = [1, 2, 3].map((createdAt) => run({ mode: "learn", chunkTarget: 1, createdAt }));
    const wrong = run({ mode: "learn", chunkTarget: 1, createdAt: 4, mistakes: [1] });
    const progress = summarizeChunkProgress([...clean, wrong], new Map());

    expect(progress.completed).toEqual(new Set([1]));
    expect(progress.chunks.get(1)?.groups[0]?.cleanStreak).toBe(0);
    expect(
        summarizeChunkProgress([...clean, wrong], new Map([[1, { breaks: [], sections: [], changedAt: 5 }]]))
            .completed.size,
    ).toBe(0);
});

describe("chunk math", () => {
    test("chunk index and range", () => {
        expect(chunkIndexOf(1)).toBe(1);
        expect(chunkIndexOf(100)).toBe(1);
        expect(chunkIndexOf(101)).toBe(2);
        expect(chunkRange(33)).toEqual({ from: 3201, to: 3300 });
    });

    test("groupsOf with custom breaks", () => {
        expect(groupsOf(1, [10, 16])).toEqual([
            { from: 1, to: 10 },
            { from: 11, to: 16 },
            { from: 17, to: 100 },
        ]);
        expect(groupsOf(2, [])).toEqual([{ from: 101, to: 200 }]);
        expect(groupsOf(1, DEFAULT_BREAKS)).toHaveLength(10);
    });

    test("validBreaks rejects unsorted, duplicate and out-of-range values", () => {
        expect(validBreaks([10, 16, 50])).toBe(true);
        expect(validBreaks([])).toBe(true);
        expect(validBreaks([16, 10])).toBe(false);
        expect(validBreaks([10, 10])).toBe(false);
        expect(validBreaks([0, 10])).toBe(false);
        expect(validBreaks([10, 100])).toBe(false);
        expect(validBreaks([10.5])).toBe(false);
    });
});

describe("mastery", () => {
    test("3 clean in a row masters; unclean resets", () => {
        let p = { cleanStreak: 0, mastered: false };
        p = applyAttempt(p, true);
        p = applyAttempt(p, true);
        expect(p.mastered).toBe(false);

        p = applyAttempt(p, true);
        expect(p).toEqual({ cleanStreak: 3, mastered: true });

        expect(applyAttempt(p, false)).toEqual({ cleanStreak: 0, mastered: false });
    });

    test("chunkPercent is the floor of the mastered share", () => {
        const doc = newChunkDoc([30, 60]);
        const groups = [{ cleanStreak: 3, mastered: true }, ...doc.groups.slice(1)];

        expect(chunkPercent({ ...doc, groups })).toBe(33);
        expect(chunkPercent(masteredDoc())).toBe(100);
    });

    test("groupAttemptsFromRun: only learn/review, or practice with chunkTarget; ranked yields nothing", () => {
        expect(groupAttemptsFromRun(run({ mode: "ranked", chunkTarget: null }), defaults)).toEqual([]);
        expect(groupAttemptsFromRun(run({ mode: "lesson", chunkTarget: 1 }), defaults)).toEqual([]);
        expect(groupAttemptsFromRun(run({ mode: "practice", chunkTarget: null }), defaults)).toEqual([]);
        expect(groupAttemptsFromRun(run({ mode: "learn" }), defaults)).toHaveLength(10);
        expect(groupAttemptsFromRun(run({ mode: "review", chunkTarget: null }), defaults)).toHaveLength(10);
    });

    test("groupAttemptsFromRun: only fully covered groups count; clean = no mistake in the group", () => {
        const attempts = groupAttemptsFromRun(run({ startDigit: 1, endPos: 15, mistakes: [12] }), defaults);

        expect(attempts).toEqual([{ chunk: 1, group: 0, clean: true }]);
        expect(groupAttemptsFromRun(run({ startDigit: 1, endPos: 20, mistakes: [12] }), defaults)[1]).toEqual(
            {
                chunk: 1,
                group: 1,
                clean: false,
            },
        );
    });

    test("groupAttemptsFromRun: a targeted run only counts groups of its target chunk", () => {
        const attempts = groupAttemptsFromRun(run({ startDigit: 81, endPos: 200, chunkTarget: 2 }), defaults);

        expect(attempts.every((a) => a.chunk === 2)).toBe(true);
        expect(attempts).toHaveLength(10);
    });

    test("foldChunkProgress: runs before a breaks changedAt are ignored for that chunk; lastPracticedAt = latest counting run", () => {
        const runs = [
            run({ createdAt: 1 }),
            run({ createdAt: 2 }),
            run({ createdAt: 3 }),
            run({ createdAt: 5 }),
        ];
        const progress = foldChunkProgress(runs, new Map());

        expect(chunkPercent(progress.get(1) as ChunkDoc)).toBe(100);
        expect(progress.get(1)?.lastPracticedAt).toBe(5);

        const reset = foldChunkProgress(runs, new Map([[1, { breaks: [50], sections: [], changedAt: 4 }]]));
        const doc = reset.get(1) as ChunkDoc;

        expect(doc.breaks).toEqual([50]);
        expect(doc.groups).toEqual([
            { cleanStreak: 1, mastered: false },
            { cleanStreak: 1, mastered: false },
        ]);
        expect(doc.lastPracticedAt).toBe(5);
    });
});

describe("review", () => {
    test("errorWeights leaves out lessons, whose slips are made with the answer just shown", () => {
        expect(
            errorWeights([run({ mode: "lesson", chunkTarget: 2, mistakes: [150], createdAt: 0 })], 0).size,
        ).toBe(0);
    });

    test("errorWeights: ranked mistakes count too, decaying by half-life", () => {
        const now = 100 * DAY;
        const weights = errorWeights(
            [
                run({ mode: "ranked", chunkTarget: null, mistakes: [150], createdAt: now }),
                run({ mode: "ranked", chunkTarget: null, mistakes: [160], createdAt: now - 14 * DAY }),
            ],
            now,
        );

        expect(weights.get(2)).toBeCloseTo(1.5);
        expect(weights.has(1)).toBe(false);
    });

    test("pickReviewChunks stale: never-practiced first, then oldest lastPracticedAt", () => {
        const chunks = new Map<number, ChunkDoc>([
            [1, { ...newChunkDoc(), lastPracticedAt: 300 }],
            [2, { ...newChunkDoc(), lastPracticedAt: 100 }],
            [4, { ...newChunkDoc(), lastPracticedAt: 200 }],
        ]);

        expect(
            pickReviewChunks({
                candidates: [1, 2, 3, 4],
                chunks,
                errors: new Map(),
                strategy: "stale",
                count: 3,
            }),
        ).toEqual([3, 2, 4]);
    });

    test("pickReviewChunks errors: highest weight first, chunks without errors left out", () => {
        const errors = new Map([
            [1, 0.5],
            [3, 2],
        ]);

        expect(
            pickReviewChunks({
                candidates: [1, 2, 3],
                chunks: new Map(),
                errors,
                strategy: "errors",
                count: 5,
            }),
        ).toEqual([3, 1]);
    });

    test("pickReviewChunks mixed: alternates stale/errors, no duplicates, length ≤ count", () => {
        const chunks = new Map<number, ChunkDoc>([
            [1, { ...newChunkDoc(), lastPracticedAt: 100 }],
            [2, { ...newChunkDoc(), lastPracticedAt: 200 }],
            [3, { ...newChunkDoc(), lastPracticedAt: 300 }],
        ]);
        const errors = new Map([
            [3, 5],
            [1, 1],
        ]);
        const picked = pickReviewChunks({
            candidates: [1, 2, 3],
            chunks,
            errors,
            strategy: "mixed",
            count: 2,
        });

        expect(picked).toEqual([1, 3]);
        expect(
            pickReviewChunks({ candidates: [1, 2, 3], chunks, errors, strategy: "mixed", count: 10 }),
        ).toHaveLength(3);
    });

    test("pickReviewChunks mixed fills with unmastered chunks before mastered ones", () => {
        const chunks = new Map<number, ChunkDoc>([
            [1, { ...masteredDoc(), lastPracticedAt: 100 }],
            [2, { ...newChunkDoc(), lastPracticedAt: 200 }],
        ]);

        expect(
            pickReviewChunks({ candidates: [1, 2], chunks, errors: new Map(), strategy: "mixed", count: 1 }),
        ).toEqual([2]);
    });
});

describe("goalProgress", () => {
    test("best and chunk percentages toward the goal", () => {
        const completed = new Set([1, 2, 3, 4, 5, 6, 7, 40]);

        expect(goalProgress(3200, 3500, completed)).toEqual({
            bestPct: 91,
            chunksPct: 20,
            remaining: 300,
        });
    });

    test("past the goal caps at 100 with nothing remaining", () => {
        expect(goalProgress(3600, 3500, new Set())).toMatchObject({ bestPct: 100, remaining: 0 });
    });

    test("a goal of 0 yields zeros instead of dividing by zero", () => {
        expect(goalProgress(100, 0, new Set())).toEqual({ bestPct: 0, chunksPct: 0, remaining: 0 });
    });
});

describe("masteredChunks", () => {
    test("counts fully mastered chunks anywhere in pi", () => {
        const chunks = new Map<number, ChunkDoc>([
            [1, masteredDoc()],
            [2, newChunkDoc()],
            [40, masteredDoc()],
        ]);

        expect(masteredChunks(chunks)).toBe(2);
        expect(masteredChunks(new Map())).toBe(0);
    });
});

describe("cleanPasses", () => {
    const doc = (groups: ChunkDoc["groups"]): ChunkDoc => ({ ...newChunkDoc(), groups });

    test("counts a group's clean passes in a row toward the three that master it", () => {
        expect(cleanPasses(doc([{ cleanStreak: 2, mastered: false }]), 0)).toEqual({ passes: 2, needed: 3 });
    });

    test("shows a mastered group as full, however long its run of passes", () => {
        expect(cleanPasses(doc([{ cleanStreak: 5, mastered: true }]), 0)).toEqual({ passes: 3, needed: 3 });
        expect(cleanPasses(doc([{ cleanStreak: 0, mastered: true }]), 0)).toEqual({ passes: 3, needed: 3 });
    });

    test("reads a group the doc has no progress for as none", () => {
        expect(cleanPasses(doc([]), 4)).toEqual({ passes: 0, needed: 3 });
    });
});

test("sections use absolute positions", () => {
    expect(
        sectionForGroup(
            [
                { from: 101, to: 120 },
                { from: 121, to: 140 },
            ],
            { from: 131, to: 140 },
        ),
    ).toEqual({ from: 121, to: 140 });
});
