import { describe, expect, test } from "vitest";

import { goalFraction, paceHot, streakCrossed, streakTier, typingStreak, usualPace } from "../src/run/feel";
import type { Entry, RunRecord } from "../src/run/types";

const entry = (correct: boolean): Entry => ({ pos: 1, digit: 1, correct, t: 0 });

function rec(mode: RunRecord["mode"], digits: number, durationMs: number, createdAt: number): RunRecord {
    return {
        mode,
        inputStyle: "classic",
        startDigit: 1,
        endPos: digits,
        digits,
        livesLeft: null,
        durationMs,
        splits: [],
        mistakes: [],
        chunkTarget: null,
        threshold: null,
        challengePassed: null,
        localDay: "2026-12-11",
        createdAt,
    };
}

describe("typing streak", () => {
    test("counts the correct digits typed in a row since the last wrong one", () => {
        expect(typingStreak([])).toBe(0);
        expect(typingStreak([entry(true), entry(false), entry(true), entry(true)])).toBe(2);
        expect(typingStreak([entry(true), entry(true), entry(false)])).toBe(0);
    });

    test("tiers at 25, 50 and 100", () => {
        expect(streakTier(24)).toBe(0);
        expect(streakTier(25)).toBe(25);
        expect(streakTier(99)).toBe(50);
        expect(streakTier(250)).toBe(100);
    });

    test("reports the tier a streak has just reached", () => {
        expect(streakCrossed(24, 25)).toBe(25);
        expect(streakCrossed(25, 26)).toBeNull();
        expect(streakCrossed(49, 50)).toBe(50);
        expect(streakCrossed(50, 0)).toBeNull();
    });
});

describe("pace", () => {
    test("usual pace is 3 digits/s with fewer than 3 runs of the mode", () => {
        expect(usualPace([rec("ranked", 100, 10_000, 1), rec("ranked", 100, 10_000, 2)], "ranked")).toBe(3);
    });

    test("usual pace is the median rate of the last 10 runs of the same mode", () => {
        const runs = [
            rec("ranked", 10, 10_000, 1),
            rec("ranked", 20, 10_000, 2),
            rec("ranked", 40, 10_000, 3),
            rec("practice", 900, 10_000, 4),
        ];

        expect(usualPace(runs, "ranked")).toBe(2);

        const many = Array.from({ length: 12 }, (_, i) => rec("ranked", i < 2 ? 1000 : 10, 10_000, i));

        expect(usualPace(many, "ranked")).toBe(1);
    });

    test("runs with no duration are left out", () => {
        const runs = [rec("ranked", 0, 0, 1), rec("ranked", 10, 10_000, 2), rec("ranked", 10, 10_000, 3)];

        expect(usualPace(runs, "ranked")).toBe(3);
    });

    test("glows at 1.25 times the usual pace", () => {
        expect(paceHot(2.49, 2)).toBe(false);
        expect(paceHot(2.5, 2)).toBe(true);
    });
});

describe("goal fraction", () => {
    test("is the reached digit over the goal, capped at 1, and null without a goal", () => {
        expect(goalFraction(50, 200)).toBe(0.25);
        expect(goalFraction(500, 200)).toBe(1);
        expect(goalFraction(50, null)).toBeNull();
    });
});
