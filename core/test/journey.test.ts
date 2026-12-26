import { describe, expect, test } from "vitest";

import { nextGoal, roadFrom, stopsBetween } from "../src";

describe("the stops on the road to a goal", () => {
    test("are round numbers, near each other for a short road and further apart for a long one", () => {
        expect(stopsBetween(0, 100)).toEqual([20, 40, 60, 80]);
        expect(stopsBetween(300, 500)).toEqual([350, 400, 450]);
        expect(stopsBetween(2000, 5000)).toEqual([2500, 3000, 3500, 4000, 4500]);
        expect(stopsBetween(25_000, 100_000)).toEqual([40_000, 60_000, 80_000]);
    });

    test("stay clear of both ends when those aren't round", () => {
        expect(stopsBetween(100, 137)).toEqual([110, 120, 130]);
        expect(stopsBetween(12, 60)).toEqual([20, 30, 40, 50]);
        expect(stopsBetween(30_000, 43_000)).toEqual([32_500, 35_000, 37_500, 40_000]);
    });

    test("are five at most and lie on the road, whatever goal somebody sets", () => {
        for (let goal = 1; goal <= 100_000; goal = Math.ceil(goal * 1.07)) {
            for (const start of [0, Math.floor(goal / 3), goal - 1]) {
                const stops = stopsBetween(start, goal);

                expect(stops.length).toBeLessThanOrEqual(5);
                expect(stops.every((at) => at > start && at < goal && at % 5 === 0)).toBe(true);
            }
        }
    });
});

test("a road starts at the last goal reached before it", () => {
    expect(roadFrom(500, [])).toBe(0);
    expect(roadFrom(500, [100, 300, 750])).toBe(300);
    expect(roadFrom(300, [100, 300])).toBe(100);
});

test("the next goal is a round number well ahead, up to the last digit there is", () => {
    const most = 100_000;

    expect([0, 90, 100, 137, 1612, 1990, 7000, 80_000].map((best) => nextGoal(best, most))).toEqual([
        100, 150, 150, 200, 2000, 2500, 10_000, 100_000,
    ]);
});
