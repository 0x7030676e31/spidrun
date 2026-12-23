import { describe, expect, test } from "vitest";

import { chartOf, compare, dayLogOf, digitsIn, type Mode, measure, type Run } from "../src";

let made = 0;

const run = (day: string, mode: Mode, to: number, over: Partial<Run> = {}): Run => ({
    id: `r${made++}`,
    mode,
    day,
    at: Date.parse(`${day}T12:00:00Z`) + made,
    from: 1,
    to,
    ms: to * 500,
    slips: [],
    splits: [],
    goal: mode === "ranked" || mode === "mercy" ? 10 : null,
    xp: 0,
    coins: 0,
    earned: [[1, to]],
    clean: [],
    aided: [],
    bonus: [],
    learned: [],
    checkpoints: [],
    ...over,
});

const TODAY = "2026-12-23";

describe("days", () => {
    test("each day has its runs and whether it kept the streak", () => {
        const late = run("2026-12-20", "ranked", 8);
        const early = run("2026-12-20", "learn", 25, { at: 5 });
        const { days, first } = dayLogOf([late, run("2026-12-21", "mercy", 40), early]);

        expect(days.get("2026-12-20")).toEqual({ runs: [early, late], done: false, record: null });
        expect(days.get("2026-12-21")).toMatchObject({ done: true });
        expect(days.has("2026-12-22")).toBe(false);
        expect(first).toBe("2026-12-20");
    });

    test("a day's new best is its furthest ranked run, and the very first one is none", () => {
        const best = run("2026-12-21", "ranked", 70);
        const { days } = dayLogOf([
            run("2026-12-20", "ranked", 40),
            run("2026-12-20", "ranked", 50),
            run("2026-12-21", "ranked", 60),
            best,
            run("2026-12-21", "mercy", 200),
            run("2026-12-22", "ranked", 70),
        ]);

        expect([...days.values()].map(({ record }) => record)).toEqual([null, best.id, null]);
    });

    test("runs that arrive late from another device land on their own day", () => {
        const runs = [run("2026-12-22", "ranked", 90), run("2026-12-20", "ranked", 120)];

        expect(dayLogOf(runs).days.get("2026-12-22")?.record).toBeNull();
        expect([...dayLogOf(runs).days.keys()]).toEqual(["2026-12-20", "2026-12-22"]);
    });

    test("the longest streak and the totals", () => {
        const log = dayLogOf([
            run("2026-11-29", "ranked", 20),
            run("2026-11-30", "ranked", 20),
            run("2026-12-01", "mercy", 20),
            run("2026-12-03", "ranked", 20, { ms: null }),
            run("2026-12-04", "learn", 25),
        ]);

        expect(log).toMatchObject({ longest: 3, digits: 105, ms: 42_500 });
    });

    test("nothing typed yet", () => {
        expect(dayLogOf([])).toEqual({ days: new Map(), first: null, longest: 0, digits: 0, ms: 0 });
    });

    test("digits count each time they are typed from memory, not where they are", () => {
        const lesson = run(TODAY, "learn", 150, {
            earned: [
                [101, 125],
                [101, 125],
            ],
        });

        expect(digitsIn(lesson)).toBe(50);
    });
});

describe("one number for a stretch of days", () => {
    const { days } = dayLogOf([
        run("2026-12-22", "ranked", 100, { ms: 50_000, slips: [4, 9, 101] }),
        run("2026-12-23", "ranked", 50, { ms: 10_000 }),
        run("2026-12-23", "ranked", 30, { ms: null }),
        run("2026-12-23", "mercy", 120, { ms: 1000 }),
        run("2026-12-23", "learn", 25, { slips: [3, 3] }),
    ]);
    const from = "2026-12-22";

    test("distance is the furthest from digit 1, with and without mercy", () => {
        expect(measure(days, "distance", from, TODAY)).toBe(120);
        expect(measure(days, "distance", from, from)).toBe(100);
    });

    test("digits are all of them", () => {
        expect(measure(days, "digits", from, TODAY)).toBe(325);
    });

    test("pace is ranked digits a second, without runs that were interrupted", () => {
        expect(measure(days, "pace", from, TODAY)).toBe(2.5);
    });

    test("accuracy is right digits out of all keys, in percent", () => {
        expect(measure(days, "accuracy", from, TODAY)).toBeCloseTo((100 * 325) / 330);
    });

    test("nothing that counts gives nothing", () => {
        const lessons = dayLogOf([run(TODAY, "learn", 25)]).days;

        expect(measure(lessons, "distance", TODAY, TODAY)).toBeNull();
        expect(measure(lessons, "pace", TODAY, TODAY)).toBeNull();
        expect(measure(lessons, "digits", "2026-12-01", "2026-12-02")).toBeNull();
        expect(measure(lessons, "accuracy", "2026-12-01", "2026-12-02")).toBeNull();
    });
});

describe("the chart", () => {
    const log = dayLogOf([run("2026-10-26", "ranked", 80), run(TODAY, "ranked", 100)]);

    test("a point for each day, up to today", () => {
        const points = chartOf(log, "distance", 7, TODAY);

        expect(points).toHaveLength(7);
        expect(points[0]).toEqual({ from: "2026-12-17", to: "2026-12-17", value: null });
        expect(points.at(-1)).toEqual({ from: TODAY, to: TODAY, value: 100 });
    });

    test("longer stretches have a point for each week", () => {
        const points = chartOf(log, "distance", 90, TODAY);

        expect(points).toHaveLength(12);
        expect(points.at(-1)).toEqual({ from: "2026-12-17", to: TODAY, value: 100 });
        expect(points[0]?.from).toBe("2026-10-01");
        expect(chartOf(log, "distance", 365, TODAY)).toHaveLength(52);
    });

    test("compares with the stretch before only when all of that was there", () => {
        expect(compare(log, "distance", 30, TODAY)).toEqual({ now: 100, before: null });
        expect(compare(log, "distance", 7, TODAY)).toEqual({ now: 100, before: null });

        const older = dayLogOf([
            run("2026-10-25", "learn", 25),
            run("2026-11-01", "ranked", 60),
            run(TODAY, "ranked", 100),
        ]);

        expect(compare(older, "distance", 30, TODAY)).toEqual({ now: 100, before: 60 });
    });
});
