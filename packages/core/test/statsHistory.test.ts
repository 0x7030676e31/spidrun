import { describe, expect, test } from "vitest";

import type { DaySummary } from "../src/days/days";
import type { RunRecord } from "../src/run/types";
import {
    historySeries,
    rangeStart,
    rangeSummary,
    STATS_METRICS,
    STATS_RANGES,
    seriesSummary,
    weekStart,
} from "../src/stats/history";
import { addDays } from "../src/util/day";

const TODAY = "2026-12-13";

function run(overrides: Partial<RunRecord>): RunRecord {
    return {
        mode: "ranked",
        inputStyle: "classic",
        startDigit: 1,
        endPos: 100,
        digits: 100,
        livesLeft: 0,
        durationMs: 25_000,
        splits: [],
        mistakes: [],
        chunkTarget: null,
        threshold: 1,
        challengePassed: null,
        localDay: TODAY,
        createdAt: new Date(2026, 11, 13, 12).getTime(),
        ...overrides,
    };
}

function summary(day: string, done: boolean): DaySummary {
    return { day, bestRanked: null, challengePassed: false, practiceDigits: 0, done };
}

const at = (points: ReturnType<typeof historySeries>, day: string) => points.find((p) => p.start === day);

describe("stats ranges", () => {
    test("lists the metrics and ranges in order", () => {
        expect(STATS_METRICS).toEqual(["best", "digits", "pace", "accuracy"]);
        expect(STATS_RANGES).toEqual([7, 30, 90, 365]);
    });

    test("weeks start on Monday", () => {
        expect(weekStart("2026-12-13")).toBe("2026-12-07");
        expect(weekStart("2026-12-07")).toBe("2026-12-07");
    });

    test("a range ends today, inclusive; a year is 52 weeks ending with this one", () => {
        expect(rangeStart(30, TODAY)).toBe("2026-11-14");
        expect(rangeStart(365, TODAY)).toBe(weekStart(addDays(TODAY, -51 * 7)));
    });
});

describe("history series", () => {
    const runs = [
        run({ localDay: "2026-12-10", digits: 120 }),
        run({ localDay: "2026-12-10", mode: "noMercy", digits: 150 }),
        run({ localDay: "2026-12-11", mode: "practice", digits: 999 }),
    ];

    test("best run takes the day's top ranked or No mercy run and leaves other days empty", () => {
        const points = historySeries(runs, "best", 30, TODAY);

        expect(points).toHaveLength(30);
        expect(points.at(-1)?.start).toBe(TODAY);
        expect(at(points, "2026-12-10")).toMatchObject({ value: 150, mode: "noMercy" });
        expect(at(points, "2026-12-11")?.value).toBeNull();
    });

    test("digits typed sums every run but lessons", () => {
        const points = historySeries(
            [
                run({ localDay: "2026-12-09", mode: "lesson", digits: 30 }),
                run({ localDay: "2026-12-10", mode: "practice", digits: 40 }),
                run({ localDay: "2026-12-10", digits: 60 }),
            ],
            "digits",
            7,
            TODAY,
        );

        expect(at(points, "2026-12-09")?.value).toBeNull();
        expect(at(points, "2026-12-10")?.value).toBe(100);
    });

    test("pace is the day's digits over its seconds, skipping empty runs", () => {
        const points = historySeries(
            [
                run({ digits: 100, durationMs: 20_000 }),
                run({ digits: 50, durationMs: 30_000 }),
                run({ digits: 0, durationMs: 90_000 }),
            ],
            "pace",
            7,
            TODAY,
        );

        expect(at(points, TODAY)?.value).toBe(3);
    });

    test("accuracy counts digits against mistakes, skipping lessons", () => {
        const points = historySeries(
            [
                run({ digits: 90, mistakes: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] }),
                run({ digits: 10 }),
                run({ mode: "lesson", digits: 5, mistakes: [1, 2, 3, 4, 5] }),
            ],
            "accuracy",
            7,
            TODAY,
        );

        expect(at(points, TODAY)?.value).toBeCloseTo(90.909, 2);
    });

    test("counts a run on its stored day, not on the date it was saved", () => {
        const late = run({
            localDay: "2026-12-12",
            digits: 77,
            createdAt: new Date(2026, 11, 13, 1, 30).getTime(),
        });
        const points = historySeries([late], "best", 7, TODAY);

        expect(at(points, "2026-12-12")?.value).toBe(77);
        expect(at(points, TODAY)?.value).toBeNull();
    });

    test("a year groups by week: max, sum and total-over-total pace", () => {
        const week = [
            run({ localDay: "2026-12-08", digits: 100, durationMs: 10_000 }),
            run({ localDay: "2026-12-09", digits: 20, durationMs: 40_000 }),
        ];
        const best = historySeries(week, "best", 365, TODAY);

        expect(best).toHaveLength(52);
        expect(best.at(-1)).toMatchObject({ start: "2026-12-07", end: "2026-12-13", value: 100 });
        expect(historySeries(week, "digits", 365, TODAY).at(-1)?.value).toBe(120);
        expect(historySeries(week, "pace", 365, TODAY).at(-1)?.value).toBe(2.4);
    });

    test("sums up the whole range in one number", () => {
        expect(seriesSummary(runs, "best", 30, TODAY)).toBe(150);
        expect(seriesSummary(runs, "pace", 30, TODAY)).toBeCloseTo(270 / 50, 5);
        expect(seriesSummary([], "accuracy", 30, TODAY)).toBeNull();
    });
});

describe("range summary", () => {
    test("counts done days, digits, time and runs in the range", () => {
        const runs = [
            run({ localDay: "2026-12-12", digits: 40, durationMs: 1000 }),
            run({ localDay: "2026-12-13", digits: 60, durationMs: 2000 }),
            run({ localDay: "2026-12-13", mode: "lesson", digits: 30, durationMs: 3000 }),
            run({ localDay: "2026-11-01", digits: 500, durationMs: 9000 }),
        ];
        const summaries = new Map([
            ["2026-12-12", summary("2026-12-12", true)],
            ["2026-12-13", summary("2026-12-13", true)],
            ["2026-11-01", summary("2026-11-01", true)],
        ]);

        expect(rangeSummary(runs, summaries, 7, TODAY)).toEqual({
            daysDone: 2,
            days: 7,
            digits: 100,
            timeMs: 6000,
            runs: 3,
        });
    });

    test("a year ending on a Monday counts only the days up to today", () => {
        expect(rangeSummary([], new Map(), 365, "2026-12-14").days).toBe(51 * 7 + 1);
    });
});
