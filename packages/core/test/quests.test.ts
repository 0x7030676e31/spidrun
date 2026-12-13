import { describe, expect, test } from "vitest";

import { summarizeDay } from "../src/days/days";
import {
    CHEST_DECIMALS,
    CHEST_TAPS,
    chestDecimals,
    chestTaps,
    dailyQuests,
    QUESTS_PER_DAY,
    questProgress,
} from "../src/progression/quests";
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
        threshold: 30,
        challengePassed: null,
        localDay: "2026-12-14",
        createdAt: 0,
        ...overrides,
    };
}

const progress = (kind: Parameters<typeof questProgress>[0]["kind"], target: number, runs: RunRecord[]) =>
    questProgress({ kind, target }, runs, summarizeDay("2026-12-14", runs));

describe("daily quests", () => {
    test("three different quests a day, the same on every call for that day", () => {
        const quests = dailyQuests("2026-12-14");

        expect(quests).toHaveLength(QUESTS_PER_DAY);
        expect(new Set(quests.map((q) => q.kind)).size).toBe(3);
        expect(dailyQuests("2026-12-14")).toEqual(quests);
    });

    test("the draw changes from day to day", () => {
        const days = Array.from({ length: 10 }, (_, i) => JSON.stringify(dailyQuests(`2026-12-${10 + i}`)));

        expect(new Set(days).size).toBeGreaterThan(5);
    });

    test("digits counts every correct digit today", () => {
        expect(progress("digits", 300, [run({ digits: 120 }), run({ mode: "lesson", digits: 200 })])).toEqual(
            {
                value: 320,
                done: true,
            },
        );
    });

    test("target, challenge, lesson and review are done or not", () => {
        expect(progress("target", 1, [run({ digits: 29, endPos: 29 })]).done).toBe(false);
        expect(progress("target", 1, [run({ digits: 30, endPos: 30 })]).done).toBe(true);
        expect(progress("challenge", 1, [run({ mode: "challenge", challengePassed: true })]).done).toBe(true);
        expect(progress("lesson", 1, [run({ mode: "lesson", digits: 10, chunkTarget: 1 })]).done).toBe(true);
        expect(progress("review", 1, [run({ mode: "review", endPos: 100, chunkTarget: 1 })]).done).toBe(true);
        expect(progress("review", 1, [run({ mode: "review", endPos: 0, chunkTarget: 1 })]).done).toBe(false);
    });

    test("a review counts only once its whole chunk is typed", () => {
        expect(progress("review", 1, [run({ mode: "review", endPos: 1, chunkTarget: 1 })]).done).toBe(false);
        expect(progress("review", 1, [run({ mode: "review", endPos: 99, chunkTarget: 1 })]).done).toBe(false);
    });

    test("rankedRun takes the best ranked run today", () => {
        expect(progress("rankedRun", 50, [run({ digits: 40 }), run({ digits: 20 })])).toEqual({
            value: 40,
            done: false,
        });
    });

    test("cleanChunk needs a learn run over a whole chunk with no mistakes", () => {
        const whole = run({ mode: "learn", startDigit: 101, endPos: 200, digits: 100, chunkTarget: 2 });

        expect(progress("cleanChunk", 1, [whole]).done).toBe(true);
        expect(progress("cleanChunk", 1, [{ ...whole, mistakes: [150] }]).done).toBe(false);
        expect(progress("cleanChunk", 1, [{ ...whole, endPos: 199 }]).done).toBe(false);
    });

    test("cleanChunk takes any run that typed a whole chunk cleanly", () => {
        const review = run({ mode: "review", startDigit: 101, endPos: 200, digits: 100, chunkTarget: 2 });
        const ranked = run({ startDigit: 1, endPos: 130, digits: 130, mistakes: [120] });

        expect(progress("cleanChunk", 1, [review]).done).toBe(true);
        expect(progress("cleanChunk", 1, [ranked]).done).toBe(true);
        expect(progress("cleanChunk", 1, [{ ...ranked, mistakes: [50] }]).done).toBe(false);
        expect(
            progress("cleanChunk", 1, [run({ mode: "lesson", startDigit: 1, endPos: 100, digits: 400 })])
                .done,
        ).toBe(false);
    });
});

describe("chests", () => {
    test("three taps, each keeping or raising the tier by one, the same for a day and slot", () => {
        const taps = chestTaps("2026-12-14", 0);

        expect(taps).toHaveLength(CHEST_TAPS);
        expect(chestTaps("2026-12-14", 0)).toEqual(taps);

        let before = 0;

        for (const tier of taps) {
            expect(tier - before).toBeGreaterThanOrEqual(0);
            expect(tier - before).toBeLessThanOrEqual(1);
            before = tier;
        }
    });

    test("upgrades happen about 30% of the time", () => {
        let ups = 0;

        for (let d = 0; d < 300; d++) {
            ups += chestTaps(`day-${d}`, d % 3).at(-1) ?? 0;
        }

        expect(ups / (300 * CHEST_TAPS)).toBeGreaterThan(0.2);
        expect(ups / (300 * CHEST_TAPS)).toBeLessThan(0.4);
    });

    test("pays by the final tier", () => {
        expect(CHEST_DECIMALS).toEqual([15, 40, 100, 250]);
        expect(chestDecimals("2026-12-14", 0)).toBe(CHEST_DECIMALS[chestTaps("2026-12-14", 0).at(-1) ?? 0]);
    });
});
