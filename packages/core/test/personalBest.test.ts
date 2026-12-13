import { describe, expect, it } from "vitest";

import { bestSegments, isNewBest, personalBest } from "../src/run/personalBest";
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
        threshold: null,
        challengePassed: null,
        localDay: "2026-12-01",
        createdAt: 1000,
        ...overrides,
    };
}

describe("personalBest", () => {
    it("picks the most digits", () => {
        const best = run({ digits: 80, createdAt: 2 });

        expect(personalBest([run({ digits: 50 }), best, run({ digits: 70 })])).toBe(best);
    });

    it("breaks a digit tie by most lives", () => {
        const best = run({ digits: 80, livesLeft: 2, createdAt: 2 });

        expect(personalBest([run({ digits: 80, livesLeft: 1, createdAt: 1 }), best])).toBe(best);
    });

    it("breaks a full tie by the earliest run", () => {
        const first = run({ digits: 80, livesLeft: 1, createdAt: 1 });

        expect(personalBest([run({ digits: 80, livesLeft: 1, createdAt: 5 }), first])).toBe(first);
    });

    it("ignores non-ranked runs", () => {
        const ranked = run({ digits: 10 });

        expect(personalBest([run({ mode: "practice", digits: 500 }), ranked])).toBe(ranked);
    });

    it("returns null without ranked runs", () => {
        expect(personalBest([])).toBeNull();
        expect(personalBest([run({ mode: "learn" })])).toBeNull();
    });
});

describe("isNewBest", () => {
    it("is a best when it beats the best before it, or there was none", () => {
        expect(isNewBest(run({ digits: 10 }), null)).toBe(true);
        expect(isNewBest(run({ digits: 60 }), run({ digits: 50 }))).toBe(true);
        expect(isNewBest(run({ digits: 40 }), run({ digits: 50 }))).toBe(false);
    });

    it("never counts a run with no digits", () => {
        expect(isNewBest(run({ digits: 0, endPos: 0 }), null)).toBe(false);
    });
});

describe("bestSegments", () => {
    it("folds the best segment times over ranked runs", () => {
        const runs = [
            run({ splits: [60_000, 125_000], createdAt: 1 }),
            run({ splits: [61_000, 119_000], createdAt: 2 }),
            run({ mode: "practice", splits: [1_000, 2_000], createdAt: 3 }),
        ];

        expect(bestSegments(runs)).toEqual([60_000, 58_000]);
    });

    it("is empty without ranked runs", () => {
        expect(bestSegments([])).toEqual([]);
    });
});
