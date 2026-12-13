import { describe, expect, it } from "vitest";

import { gradeRanked, tiersPassed } from "../src/run/grading";
import type { RunRecord } from "../src/run/types";

function run(overrides: Partial<RunRecord>): RunRecord {
    return {
        mode: "ranked",
        inputStyle: "classic",
        startDigit: 1,
        endPos: 50,
        digits: 50,
        livesLeft: 0,
        durationMs: 60_000,
        splits: [],
        mistakes: [],
        chunkTarget: null,
        threshold: 30,
        challengePassed: null,
        localDay: "2026-12-01",
        createdAt: 1000,
        ...overrides,
    };
}

const noContext = { doneBefore: false, pbBefore: null, goal: null };

describe("tiersPassed", () => {
    it("lists the milestone tiers at or below the count, lowest first", () => {
        expect(tiersPassed(0)).toEqual([]);
        expect(tiersPassed(19)).toEqual([]);
        expect(tiersPassed(20)).toEqual([20]);
        expect(tiersPassed(499)).toEqual([20, 100]);
        expect(tiersPassed(1000)).toEqual([20, 100, 500, 1000]);
        expect(tiersPassed(5000)).toEqual([20, 100, 500, 1000]);
    });
});

describe("gradeRanked", () => {
    it("reaches today's target from the run's own threshold", () => {
        expect(gradeRanked(run({ digits: 30 }), noContext).target).toEqual({
            value: 30,
            reached: true,
            byThisRun: true,
        });
        expect(gradeRanked(run({ digits: 29 }), noContext).target).toEqual({
            value: 30,
            reached: false,
            byThisRun: false,
        });
    });

    it("does not credit this run when today was already done", () => {
        const grade = gradeRanked(run({ digits: 80 }), { ...noContext, doneBefore: true });

        expect(grade.target.reached).toBe(true);
        expect(grade.target.byThisRun).toBe(false);
    });

    it("treats a missing or zero threshold as a target of 1", () => {
        expect(gradeRanked(run({ threshold: null, digits: 1 }), noContext).target.value).toBe(1);
        expect(gradeRanked(run({ threshold: 0, digits: 0 }), noContext).target.reached).toBe(false);
    });

    it("compares with the best before the run", () => {
        const pb = run({ digits: 120, createdAt: 1 });

        expect(gradeRanked(run({ digits: 121 }), { ...noContext, pbBefore: pb }).best).toEqual({
            before: 120,
            newBest: true,
        });
        expect(gradeRanked(run({ digits: 90 }), { ...noContext, pbBefore: pb }).best).toEqual({
            before: 120,
            newBest: false,
        });
        expect(gradeRanked(run({ digits: 5 }), noContext).best).toEqual({ before: 0, newBest: true });
        expect(gradeRanked(run({ digits: 0 }), noContext).best.newBest).toBe(false);
    });

    it("grades the goal only when one is set", () => {
        expect(gradeRanked(run({ digits: 50 }), noContext).goal).toBeNull();
        expect(gradeRanked(run({ digits: 50 }), { ...noContext, goal: 100 }).goal).toEqual({
            value: 100,
            reached: false,
        });
        expect(gradeRanked(run({ digits: 100 }), { ...noContext, goal: 100 }).goal).toEqual({
            value: 100,
            reached: true,
        });
    });

    it("carries the count and its tiers", () => {
        const grade = gradeRanked(run({ digits: 130 }), noContext);

        expect(grade.digits).toBe(130);
        expect(grade.tiers).toEqual([20, 100]);
    });
});
