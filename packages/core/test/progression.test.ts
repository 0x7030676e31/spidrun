import { describe, expect, test } from "vitest";

import { badgeFor, levelGain, levelOf, levelUpDecimals, xpForLevel, xpOf } from "../src/progression/level";
import {
    bestChunks,
    MASTERY_TIERS,
    masteryDecimals,
    masteryPoints,
    masteryTier,
} from "../src/progression/mastery";
import type { RunRecord } from "../src/run/types";

function run(overrides: Partial<RunRecord>): RunRecord {
    return {
        mode: "ranked",
        inputStyle: "classic",
        startDigit: 1,
        endPos: 0,
        digits: 0,
        livesLeft: 0,
        durationMs: 1000,
        splits: [],
        mistakes: [],
        chunkTarget: null,
        threshold: 1,
        challengePassed: null,
        localDay: "2026-12-14",
        createdAt: 0,
        ...overrides,
    };
}

describe("levels", () => {
    test("XP is every correct digit ever typed, in any mode", () => {
        expect(
            xpOf([
                run({ digits: 120 }),
                run({ mode: "sequence", digits: 30 }),
                run({ mode: "lesson", startDigit: 1, endPos: 100, digits: 50 }),
            ]),
        ).toBe(200);
    });

    test("a lesson counts as one pass over its range, however many times its pieces were typed", () => {
        expect(
            xpOf([run({ mode: "lesson", startDigit: 101, endPos: 150, digits: 340, chunkTarget: 2 })]),
        ).toBe(50);
    });

    test("each level needs 12 XP more than the one before", () => {
        expect(xpForLevel(1)).toBe(100);
        expect(xpForLevel(2)).toBe(112);
        expect(xpForLevel(100)).toBe(1288);
    });

    test("the level, and the XP into it and needed for the next", () => {
        expect(levelOf(0)).toEqual({ level: 1, into: 0, needed: 100 });
        expect(levelOf(99)).toEqual({ level: 1, into: 99, needed: 100 });
        expect(levelOf(100)).toEqual({ level: 2, into: 0, needed: 112 });
        expect(levelOf(212)).toEqual({ level: 3, into: 0, needed: 124 });
    });

    test("level-ups pay 10 decimals, and 100 on each tenth level", () => {
        expect(levelUpDecimals(1)).toBe(0);
        expect(levelUpDecimals(2)).toBe(10);
        expect(levelUpDecimals(10)).toBe(8 * 10 + 100);
        expect(levelUpDecimals(21)).toBe(18 * 10 + 2 * 100);
    });

    test("a run's gain within one level", () => {
        expect(levelGain(30, 50)).toEqual({
            xp: 50,
            before: { level: 1, into: 30, needed: 100 },
            after: { level: 1, into: 80, needed: 100 },
            decimals: 0,
            rankUp: false,
        });
    });

    test("a run's gain across levels pays their decimals", () => {
        const gain = levelGain(90, 130);

        expect(gain.before.level).toBe(1);
        expect(gain.after).toEqual({ level: 3, into: 8, needed: 124 });
        expect(gain.decimals).toBe(20);
        expect(gain.rankUp).toBe(false);
    });

    test("reaching a tenth level is a rank up", () => {
        const gain = levelGain(1330, 5);

        expect(gain.after.level).toBe(10);
        expect(gain.decimals).toBe(100);
        expect(gain.rankUp).toBe(true);
    });

    test("a run with no digits gains nothing", () => {
        const gain = levelGain(30, 0);

        expect(gain.after).toEqual(gain.before);
        expect(gain.decimals).toBe(0);
    });
});

describe("badges", () => {
    test("a new badge every ten levels: the band moves on and gems build up within the hundred", () => {
        expect(badgeFor(1)).toEqual({ tier: 0, frame: "circle", band: 0, gems: 0, rings: 0 });
        expect(badgeFor(19)).toMatchObject({ tier: 1, band: 1, gems: 0 });
        expect(badgeFor(35)).toMatchObject({ tier: 3, band: 3, gems: 1 });
        expect(badgeFor(99)).toMatchObject({ tier: 9, frame: "circle", band: 9, gems: 3 });
    });

    test("the frame changes every hundred levels, and past the last one it gains rings", () => {
        expect(badgeFor(100)).toMatchObject({ frame: "shield", band: 0, gems: 0 });
        expect(badgeFor(250).frame).toBe("hexagon");
        expect(badgeFor(399).frame).toBe("star");
        expect(badgeFor(400)).toMatchObject({ frame: "crest", rings: 0 });
        expect(badgeFor(3000)).toMatchObject({ frame: "crest", rings: 26, tier: 300 });
    });
});

describe("mastery points", () => {
    test("a run adds its correct digits that fell inside each chunk it touched", () => {
        const points = masteryPoints([run({ startDigit: 1, endPos: 250, digits: 250 })]);

        expect([...points]).toEqual([
            [1, 100],
            [2, 100],
            [3, 50],
        ]);
    });

    test("practice, learn, review and Legendary count; sequence and challenge don't", () => {
        const points = masteryPoints([
            run({ mode: "practice", startDigit: 101, endPos: 150, digits: 50 }),
            run({ mode: "learn", startDigit: 101, endPos: 200, digits: 100, chunkTarget: 2 }),
            run({ mode: "review", startDigit: 101, endPos: 200, digits: 100, chunkTarget: 2 }),
            run({ mode: "legendary", startDigit: 101, endPos: 120, digits: 20, chunkTarget: 2 }),
            run({ mode: "sequence", startDigit: 101, endPos: 200, digits: 30 }),
            run({ mode: "challenge", startDigit: 101, endPos: 200, digits: 30 }),
        ]);

        expect(points.get(2)).toBe(270);
    });

    test("a lesson gives its chunk one pass over its range", () => {
        const points = masteryPoints([
            run({ mode: "lesson", startDigit: 101, endPos: 110, digits: 640, chunkTarget: 2 }),
            run({ mode: "lesson", startDigit: 101, endPos: 150, digits: 30, chunkTarget: 2 }),
        ]);

        expect(points.get(2)).toBe(40);
    });

    test("a run with nothing committed adds nothing", () => {
        expect(masteryPoints([run({ startDigit: 1, endPos: 0 })]).size).toBe(0);
    });

    test("tiers: Bronze 300, Silver 1,000, Gold 3,000, Emerald 10,000, Diamond 30,000", () => {
        expect(MASTERY_TIERS.map((t) => [t.name, t.points, t.decimals])).toEqual([
            ["Bronze", 300, 20],
            ["Silver", 1000, 50],
            ["Gold", 3000, 100],
            ["Emerald", 10_000, 200],
            ["Diamond", 30_000, 500],
        ]);
        expect(masteryTier(299)).toBe(-1);
        expect(masteryTier(300)).toBe(0);
        expect(masteryTier(30_000)).toBe(4);
    });

    test("reaching tiers pays decimals, every tier up to the one held", () => {
        expect(
            masteryDecimals(
                new Map([
                    [1, 1000],
                    [2, 299],
                    [3, 3000],
                ]),
            ),
        ).toBe(20 + 50 + (20 + 50 + 100));
    });

    test("the best chunks: most points first, then the lower chunk", () => {
        const best = bestChunks(
            new Map([
                [3, 500],
                [1, 2000],
                [2, 500],
            ]),
            2,
        );

        expect(best).toEqual([
            { chunk: 1, points: 2000, tier: 1 },
            { chunk: 2, points: 500, tier: 0 },
        ]);
    });
});
