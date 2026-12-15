import { describe, expect, test } from "vitest";

import type { DaySummary } from "../src/days/days";
import type { RunRecord } from "../src/run/types";
import { addMonths, firstMonth, monthWeeks, newBestDays, yearWeeks } from "../src/stats/calendar";
import { dayDetail } from "../src/stats/dayDetail";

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
        createdAt: 0,
        ...overrides,
    };
}

function summaries(days: Record<string, boolean>): Map<string, DaySummary> {
    return new Map(
        Object.entries(days).map(([day, done]) => [
            day,
            { day, bestRanked: null, challengePassed: false, practiceDigits: 0, done },
        ]),
    );
}

const cell = (weeks: ReturnType<typeof monthWeeks>, day: string) =>
    weeks.flat().find((c) => c !== null && c.day === day);

describe("calendar months", () => {
    test("steps months across years", () => {
        expect(addMonths("2026-12", 1)).toBe("2027-01");
        expect(addMonths("2026-01", -1)).toBe("2025-12");
    });

    test("starts at the oldest run's month, or this month without runs", () => {
        expect(firstMonth([run({ localDay: "2026-03-02" }), run({ localDay: "2026-11-30" })], TODAY)).toBe(
            "2026-03",
        );
        expect(firstMonth([], TODAY)).toBe("2026-12");
    });

    test("pads a month that starts on Sunday and keeps every row seven wide", () => {
        const weeks = monthWeeks("2026-11", new Map(), [], new Set(), TODAY);

        expect(weeks[0]?.slice(0, 6)).toEqual([null, null, null, null, null, null]);
        expect(weeks[0]?.[6]?.date).toBe(1);
        expect(weeks).toHaveLength(6);
        expect(weeks.at(-1)?.[0]?.date).toBe(30);
        expect(weeks.every((week) => week.length === 7)).toBe(true);
    });

    test("needs six rows for March 2026 and five for December 2026", () => {
        expect(monthWeeks("2026-03", new Map(), [], new Set(), TODAY)).toHaveLength(6);
        expect(monthWeeks("2026-12", new Map(), [], new Set(), TODAY)).toHaveLength(5);
    });
});

describe("day states", () => {
    const weeks = monthWeeks(
        "2026-12",
        summaries({ "2026-12-01": true, "2026-12-02": false, "2026-12-04": false }),
        ["2026-12-03"],
        new Set(["2026-12-01"]),
        TODAY,
    );

    test("reads done, frozen, played, empty and future", () => {
        expect(cell(weeks, "2026-12-01")?.state).toBe("done");
        expect(cell(weeks, "2026-12-02")?.state).toBe("played");
        expect(cell(weeks, "2026-12-03")?.state).toBe("frozen");
        expect(cell(weeks, "2026-12-05")?.state).toBe("empty");
        expect(cell(weeks, "2026-12-14")?.state).toBe("future");
    });

    test("knows a frozen day still has runs to show", () => {
        const frozenPlayed = monthWeeks(
            "2026-12",
            summaries({ "2026-12-02": false }),
            ["2026-12-02"],
            new Set(),
            TODAY,
        );

        expect(cell(frozenPlayed, "2026-12-02")).toMatchObject({ state: "frozen", hasRuns: true });
        expect(cell(frozenPlayed, "2026-12-05")?.hasRuns).toBe(false);
    });

    test("a day with only a lesson still reads as played", () => {
        expect(cell(weeks, "2026-12-04")?.state).toBe("played");
    });

    test("marks only today, and the days with a new best", () => {
        expect(
            weeks
                .flat()
                .filter((c) => c?.today === true)
                .map((c) => c?.day),
        ).toEqual([TODAY]);
        expect(cell(weeks, "2026-12-01")?.newBest).toBe(true);
        expect(cell(weeks, "2026-12-02")?.newBest).toBe(false);
    });

    test("marks a passed challenge", () => {
        const withChallenge = new Map([
            [
                "2026-12-05",
                { day: "2026-12-05", bestRanked: null, challengePassed: true, practiceDigits: 0, done: true },
            ],
        ]);

        expect(
            cell(monthWeeks("2026-12", withChallenge, [], new Set(), TODAY), "2026-12-05")?.challenge,
        ).toBe(true);
    });
});

describe("streak bands", () => {
    test("join done and frozen neighbours within a row only", () => {
        const weeks = monthWeeks(
            "2026-12",
            summaries({ "2026-12-07": true, "2026-12-08": true, "2026-12-09": true, "2026-12-11": true }),
            ["2026-12-13", "2026-12-14"],
            new Set(),
            "2026-12-20",
        );

        expect(cell(weeks, "2026-12-07")).toMatchObject({ joinLeft: false, joinRight: true });
        expect(cell(weeks, "2026-12-09")).toMatchObject({ joinLeft: true, joinRight: false });
        expect(cell(weeks, "2026-12-11")).toMatchObject({ joinLeft: false, joinRight: false });
        expect(cell(weeks, "2026-12-13")?.joinRight).toBe(false);
        expect(cell(weeks, "2026-12-14")?.joinLeft).toBe(false);
    });
});

describe("best days", () => {
    test("a run that beats the earlier best of its own mode, first runs included", () => {
        const days = newBestDays([
            run({ localDay: "A", digits: 50, createdAt: 1 }),
            run({ localDay: "B", digits: 40, createdAt: 2 }),
            run({ localDay: "B", mode: "noMercy", digits: 30, createdAt: 3 }),
            run({ localDay: "C", digits: 60, createdAt: 4 }),
            run({ localDay: "D", mode: "practice", digits: 900, createdAt: 5 }),
        ]);

        expect([...days].sort()).toEqual(["A", "B", "C"]);
    });

    test("reads the runs in the order they were played", () => {
        const days = newBestDays([
            run({ localDay: "late", digits: 60, createdAt: 9 }),
            run({ localDay: "early", digits: 80, createdAt: 1 }),
        ]);

        expect([...days]).toEqual(["early"]);
    });
});

describe("year strip", () => {
    test("has 52 weeks ending with this one, future days marked", () => {
        const weeks = yearWeeks(new Map(), [], new Set(), "2026-12-14");
        const last = weeks.at(-1) ?? [];

        expect(weeks).toHaveLength(52);
        expect(weeks.every((week) => week.length === 7)).toBe(true);
        expect(last[0]).toMatchObject({ day: "2026-12-14", state: "empty", today: true });
        expect(last.slice(1).every((c) => c.state === "future")).toBe(true);
    });
});

describe("day detail", () => {
    test("sums the day's runs, with lessons left out of digits", () => {
        const detail = dayDetail(
            [
                run({ digits: 120, durationMs: 1000 }),
                run({ mode: "noMercy", digits: 80, durationMs: 2000 }),
                run({ mode: "lesson", digits: 30, durationMs: 3000 }),
                run({ mode: "challenge", digits: 10, challengePassed: true, durationMs: 4000 }),
                run({ localDay: "2026-12-12", digits: 999 }),
            ],
            TODAY,
        );

        expect(detail).toEqual({
            day: TODAY,
            bestRanked: 120,
            bestNoMercy: 80,
            runs: 4,
            digits: 210,
            pace: 200 / 3,
            accuracy: 100,
            timeMs: 10_000,
            challengePassed: true,
        });
    });
});
