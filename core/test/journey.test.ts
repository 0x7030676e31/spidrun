import { describe, expect, test } from "vitest";

import { mainStops, nextGoal, type Run, stopsOf } from "../src";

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

    test("the smallest steps are left out first, never the first or the last", () => {
        const stops = [10, 11, 20, 40, 41].map((at, i) => ({ day: `2026-12-0${i + 1}`, at }));

        expect(mainStops(stops, 5)).toEqual(stops);
        expect(mainStops(stops, 4).map(({ at }) => at)).toEqual([10, 20, 40, 41]);
        expect(mainStops(stops, 2).map(({ at }) => at)).toEqual([10, 41]);
    });
});

test("the next goal is a round number well ahead, up to the last digit there is", () => {
    const most = 100_000;

    expect([0, 90, 100, 137, 1612, 1990, 7000, 80_000].map((best) => nextGoal(best, most))).toEqual([
        100, 150, 150, 200, 2000, 2500, 10_000, 100_000,
    ]);
});
