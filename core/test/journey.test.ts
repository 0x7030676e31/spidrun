import { describe, expect, test } from "vitest";

import { nextGoal, type Run, roundStops, stopsOf } from "../src";

const ranked = (day: string, at: number, to: number, mode: Run["mode"] = "ranked"): Run => ({
    id: `${day}-${at}`,
    mode,
    day,
    at,
    from: 1,
    to,
    ms: null,
    slips: [],
    splits: [],
    goal: null,
    earned: [],
    clean: [],
    aided: [],
    bonus: [],
    learned: [],
    checkpoints: [],
    xp: 0,
    coins: 0,
});

describe("the days the best run went further", () => {
    test("each is there once, with the best of that day", () => {
        const runs = [
            ranked("2026-12-01", 1, 20),
            ranked("2026-12-01", 2, 31),
            ranked("2026-12-02", 3, 31),
            ranked("2026-12-03", 4, 28),
            ranked("2026-12-04", 5, 60),
        ];

        expect(stopsOf(runs)).toEqual([
            { day: "2026-12-01", at: 31 },
            { day: "2026-12-04", at: 60 },
        ]);
    });

    test("runs of two devices are taken in the order they were played, and only ranked ones", () => {
        const runs = [
            ranked("2026-12-04", 5, 60),
            ranked("2026-12-01", 1, 20),
            ranked("2026-12-02", 2, 90, "mercy"),
            ranked("2026-12-03", 3, 0),
        ];

        expect(stopsOf(runs).map(({ at }) => at)).toEqual([20, 60]);
        expect(stopsOf([])).toEqual([]);
    });
});

test("there is always a round number near, and the nearer the start the closer", () => {
    expect(roundStops(9)).toEqual([]);
    expect(roundStops(35)).toEqual([10, 20, 30]);
    expect(roundStops(250).slice(-3)).toEqual([200, 225, 250]);
    expect(roundStops(600).slice(-3)).toEqual([500, 550, 600]);
    expect(roundStops(300)).toHaveLength(24);
    expect(roundStops(100_000).at(-1)).toBe(100_000);
});

test("the next goal is a round number well ahead, up to the last digit there is", () => {
    const most = 100_000;

    expect([0, 90, 100, 137, 1612, 1990, 7000, 80_000].map((best) => nextGoal(best, most))).toEqual([
        100, 150, 150, 200, 2000, 2500, 10_000, 100_000,
    ]);
});
