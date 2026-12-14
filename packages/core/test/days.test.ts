import { describe, expect, test } from "vitest";

import {
    computeStreak,
    type DaySummary,
    doneThreshold,
    streakCelebration,
    summarizeDay,
} from "../src/days/days";
import type { RunRecord } from "../src/run/types";
import { addDays, dayKeyFor, localDayKey } from "../src/util/day";

function run(overrides: Partial<RunRecord>): RunRecord {
    return {
        mode: "ranked",
        inputStyle: "classic",
        startDigit: 1,
        endPos: 0,
        digits: 0,
        livesLeft: 3,
        durationMs: 1000,
        splits: [],
        mistakes: [],
        chunkTarget: null,
        threshold: 1,
        challengePassed: null,
        localDay: "2026-12-11",
        createdAt: 0,
        ...overrides,
    };
}

function day(key: string, done: boolean): DaySummary {
    return { day: key, bestRanked: null, challengePassed: done, practiceDigits: 0, done };
}

/** Summaries for consecutive days starting at `start`; "x" = done, "." = missed. */
function days(start: string, pattern: string): DaySummary[] {
    return [...pattern].map((ch, i) => day(addDays(start, i), ch === "x"));
}

describe("day keys", () => {
    test("localDayKey uses the local date", () => {
        expect(localDayKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    });

    test("dayKeyFor with a rollover hour", () => {
        expect(dayKeyFor(new Date(2026, 0, 6, 1, 30), 2)).toBe("2026-01-05");
        expect(dayKeyFor(new Date(2026, 0, 6, 2, 0), 2)).toBe("2026-01-06");
        expect(dayKeyFor(new Date(2026, 0, 1, 0, 10), 1)).toBe("2025-12-31");
        expect(dayKeyFor(new Date(2026, 0, 6, 0, 10), 0)).toBe("2026-01-06");
    });

    test("addDays across month, year and DST edges", () => {
        expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
        expect(addDays("2026-03-28", 2)).toBe("2026-03-30");
        expect(addDays("2026-10-24", 2)).toBe("2026-10-26");
        expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
        expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    });
});

describe("doneThreshold", () => {
    test("half the reference best, at least 1", () => {
        expect([0, 1, 3200, 3201].map(doneThreshold)).toEqual([1, 1, 1600, 1601]);
    });
});

describe("summarizeDay", () => {
    test("a ranked run meeting its own stored threshold marks the day done", () => {
        expect(summarizeDay("2026-12-11", [run({ digits: 1600, threshold: 1600 })]).done).toBe(true);
        expect(summarizeDay("2026-12-11", [run({ digits: 1599, threshold: 1600 })]).done).toBe(false);
    });

    test("the stored threshold is used, so past days never flip", () => {
        expect(summarizeDay("2026-12-11", [run({ digits: 120, threshold: 100 })]).done).toBe(true);
    });

    test("an empty ranked run never counts, even with a missing threshold", () => {
        expect(summarizeDay("2026-12-11", [run({ digits: 0, threshold: null })]).done).toBe(false);
    });

    test("best ranked = most digits, tie broken by more lives left", () => {
        const summary = summarizeDay("2026-12-11", [
            run({ digits: 500, livesLeft: 1 }),
            run({ digits: 800, livesLeft: 1 }),
            run({ digits: 800, livesLeft: 3 }),
            run({ digits: 700, livesLeft: 3 }),
        ]);

        expect(summary.bestRanked).toEqual({ digits: 800, livesLeft: 3 });
    });

    test("a passed challenge alone marks the day done; practice digits are summed from practice/learn/review", () => {
        const summary = summarizeDay("2026-12-11", [
            run({ mode: "challenge", challengePassed: true, digits: 180, threshold: null }),
            run({ mode: "practice", digits: 50, threshold: null }),
            run({ mode: "learn", digits: 30, threshold: null }),
            run({ mode: "review", digits: 20, threshold: null }),
            run({ mode: "sequence", digits: 99, threshold: null }),
        ]);

        expect(summary).toEqual({
            day: "2026-12-11",
            bestRanked: null,
            challengePassed: true,
            practiceDigits: 100,
            done: true,
        });
    });

    test("only runs from that day count", () => {
        const summary = summarizeDay("2026-12-11", [run({ digits: 900, localDay: "2026-12-10" })]);

        expect(summary.bestRanked).toBeNull();
        expect(summary.done).toBe(false);
    });
});

describe("computeStreak", () => {
    test("consecutive done days count; an unfinished today does not break it", () => {
        const summaries = days("2026-12-01", "xxxx");

        expect(computeStreak(summaries, "2026-12-05")).toMatchObject({ current: 4, longest: 4 });
        expect(computeStreak([...summaries, day("2026-12-05", true)], "2026-12-05").current).toBe(5);
    });

    test("days with no summary at all count as missed", () => {
        expect(computeStreak(days("2026-12-01", "xx"), "2026-12-05").current).toBe(0);
    });

    test("7 done days earn a freeze; a miss spends it and the streak continues", () => {
        const streak = computeStreak(days("2026-12-01", "xxxxxxx.x"), "2026-12-10");

        expect(streak).toEqual({ current: 8, longest: 8, freezes: 0, frozenDays: ["2026-12-08"] });
    });

    test("freezes cap at 7", () => {
        expect(computeStreak(days("2026-11-01", "x".repeat(28)), "2026-11-29").freezes).toBe(4);
        expect(computeStreak(days("2026-09-01", "x".repeat(70)), "2026-11-10").freezes).toBe(7);
    });

    test("a bought freeze counts from its day and saves the next miss", () => {
        const summaries = days("2026-12-01", "xx.x");
        const without = computeStreak(summaries, "2026-12-04");
        const bought = computeStreak(summaries, "2026-12-04", ["2026-12-02"]);

        expect(without.current).toBe(1);
        expect(bought).toMatchObject({ current: 3, freezes: 0, frozenDays: ["2026-12-03"] });
    });

    test("bought freezes respect the cap too", () => {
        const bought = Array.from({ length: 9 }, (_, i) => `2026-12-0${i + 1}`);

        expect(computeStreak(days("2026-12-01", "x".repeat(9)), "2026-12-09", bought).freezes).toBe(7);
    });

    test("two misses with one freeze breaks the streak", () => {
        const streak = computeStreak(days("2026-12-01", "xxxxxxx..x"), "2026-12-11");

        expect(streak.current).toBe(1);
        expect(streak.longest).toBe(7);
        expect(streak.freezes).toBe(0);
    });

    test("longest is kept after a break", () => {
        const streak = computeStreak(days("2026-12-01", "xxx.xx"), "2026-12-07");

        expect(streak).toMatchObject({ current: 2, longest: 3 });
    });

    test("no summaries gives an empty streak", () => {
        expect(computeStreak([], "2026-12-11")).toEqual({
            current: 0,
            longest: 0,
            freezes: 0,
            frozenDays: [],
        });
    });
});

describe("streakCelebration", () => {
    const today = "2026-12-14";
    const hit = run({ localDay: today, digits: 40, threshold: 30 });
    const short = run({ localDay: today, digits: 20, threshold: 30 });

    test("celebrates the run that makes today done", () => {
        expect(streakCelebration({ doneBefore: false, run: hit, today, celebrated: "2026-12-13" })).toBe(
            true,
        );
    });

    test("celebrates a passed daily challenge the same way", () => {
        const challenge = run({ mode: "challenge", localDay: today, challengePassed: true });

        expect(streakCelebration({ doneBefore: false, run: challenge, today, celebrated: null })).toBe(true);
    });

    test("stays quiet for a second run on a day already done", () => {
        expect(streakCelebration({ doneBefore: true, run: hit, today, celebrated: "2026-12-13" })).toBe(
            false,
        );
    });

    test("stays quiet for a run that falls short of the target", () => {
        expect(streakCelebration({ doneBefore: false, run: short, today, celebrated: null })).toBe(false);
    });

    test("stays quiet for practice, which never makes a day done", () => {
        const practice = run({ mode: "practice", localDay: today, digits: 500 });

        expect(streakCelebration({ doneBefore: false, run: practice, today, celebrated: null })).toBe(false);
    });

    test("celebrates once a day, even if today's done state comes and goes", () => {
        expect(streakCelebration({ doneBefore: false, run: hit, today, celebrated: today })).toBe(false);
    });
});
