import { describe, expect, test } from "vitest";

import { summarizeDay } from "../src/days/days";
import { xpOf, xpOfRun } from "../src/progression/level";
import { masteryPoints } from "../src/progression/mastery";
import { questProgress } from "../src/progression/quests";
import { bestSegments, personalBest } from "../src/run/personalBest";
import type { RunRecord } from "../src/run/types";
import { decodeRun, encodeRun } from "../src/storage/codec";

function run(overrides: Partial<RunRecord> = {}): RunRecord {
    return {
        mode: "noMercy",
        inputStyle: "classic",
        startDigit: 1,
        endPos: 42,
        digits: 42,
        livesLeft: 0,
        durationMs: 20_000,
        splits: [],
        mistakes: [43],
        chunkTarget: null,
        threshold: 10,
        challengePassed: null,
        localDay: "2026-12-13",
        createdAt: 1_797_170_000_000,
        ...overrides,
    };
}

describe("no mercy records", () => {
    test("round-trip through the codec, and older modes keep their encoding", () => {
        expect(decodeRun(encodeRun(run()))).toEqual(run());
        expect(encodeRun(run({ mode: "ranked", mistakes: [43, 43, 43] }))).toBe(
            "AQAAAQFUKtAP0Mb62AYA6hMLAAAAAysAAA",
        );
        expect(
            encodeRun(
                run({ mode: "lesson", livesLeft: null, mistakes: [], chunkTarget: 1, threshold: null }),
            ),
        ).toBe("AQcAAAFUKtAP0Mb62AYA6hMAAgAAAA");
    });

    test("keep their own best, apart from ranked", () => {
        const ranked = run({ mode: "ranked", digits: 300, endPos: 300, splits: [9000, 18000, 27000] });
        const noMercy = run({ digits: 120, endPos: 120, splits: [8000] });

        expect(personalBest([ranked, noMercy], "noMercy")).toBe(noMercy);
        expect(personalBest([ranked, noMercy])).toBe(ranked);
        expect(bestSegments([ranked, noMercy], "noMercy")).toEqual([8000]);
    });

    test("count for today's target and the ranked quests", () => {
        const today = [run({ digits: 30, endPos: 30 })];
        const summary = summarizeDay("2026-12-13", today);

        expect(summary.done).toBe(true);
        expect(summary.bestRanked?.digits).toBe(30);
        expect(questProgress({ kind: "rankedRun", target: 25 }, today, summary)).toEqual({
            value: 30,
            done: true,
        });
        expect(questProgress({ kind: "target", target: 1 }, today, summary).done).toBe(true);
    });

    test("earn multiplied XP, while mastery counts plain digits", () => {
        const long = run({ digits: 500, endPos: 500 });
        const points = [...masteryPoints([long]).values()].reduce((sum, n) => sum + n, 0);

        expect(xpOfRun(long)).toBe(701);
        expect(xpOf([long, run({ mode: "ranked", digits: 10, endPos: 10 })])).toBe(711);
        expect(points).toBe(500);
    });
});
