import { describe, expect, test } from "vitest";

import { climbOf } from "../src/screens/journey/climb";

const stops = [22, 41, 130, 700, 1390, 1612].map((at, i) => ({ day: `2026-12-0${i + 1}`, at }));
const climb = (over: Partial<Parameters<typeof climbOf>[0]> = {}) =>
    climbOf({ stops, goal: 2500, reached: [100, 500], ...over });

describe("the road to the goal", () => {
    test("climbs from round number to round number and ends at the goal", () => {
        const { stations, goalAt, height, open } = climb();
        const ys = stations.map(({ y }) => y);

        expect(ys).toEqual([...ys].sort((a, b) => b - a));
        expect(ys[0]).toBeLessThan(height);
        expect(stations.at(-1)).toMatchObject({ at: 2500, flag: "goal" });
        expect(goalAt).toBe(stations.length - 1);
        expect(open).toBe("");
    });

    test("a goal of 5,000 has a stop near everyone", () => {
        const ats = climb({ goal: 5000 }).stations.map(({ at }) => at);

        expect(ats.length).toBeGreaterThan(30);
        expect(Math.max(...ats.slice(1).map((at, i) => at - (ats[i] ?? 0)))).toBe(250);
    });

    test("a goal that isn't round has a stop of its own", () => {
        expect(
            climb({ goal: 2222 })
                .stations.slice(-2)
                .map(({ at }) => at),
        ).toEqual([2000, 2222]);
    });

    test("more digits are always further up, and never on a stop", () => {
        const { posOf, placeOf } = climb();
        const poses = [0, 5, 10, 130, 700, 1390, 1612, 2499].map(posOf);

        expect(poses).toEqual([...poses].sort((a, b) => a - b));
        expect(poses.every((pos) => pos % 1 > 0.29 && pos % 1 < 0.51)).toBe(true);
        expect(placeOf(posOf(1612)).y).toBeLessThan(placeOf(posOf(1390)).y);
    });

    test("each day is said once, at the last stop passed on it", () => {
        const said = climb().stations.flatMap(({ at, day }) => (day ? [[at, day]] : []));

        expect(said).toEqual([
            [10, "2026-12-01"],
            [25, "2026-12-02"],
            [100, "2026-12-03"],
            [700, "2026-12-04"],
            [1250, "2026-12-05"],
            [1500, "2026-12-06"],
        ]);
    });

    test("behind a reached goal the road goes on, and its flag stays", () => {
        const { stations, goalAt, open, posOf } = climb({ goal: 1600 });

        expect(stations.at(-1)).toMatchObject({ at: 1600, flag: "goal" });
        expect(stations.filter(({ flag }) => flag === "old").map(({ at }) => at)).toEqual([100, 500]);
        expect(open).not.toBe("");
        expect(posOf(1612)).toBeGreaterThan(goalAt);
    });

    test("many small goals don't make a forest of flags", () => {
        const reached = Array.from({ length: 200 }, (_, i) => 1001 + i);

        expect(climb({ reached }).stations.filter(({ flag }) => flag === "old")).toHaveLength(1);
    });

    test("at the last digit there is nowhere to go on to", () => {
        const { open, posOf, goalAt, placeOf, stations } = climb({
            stops: [{ day: "2026-12-01", at: 100_000 }],
            goal: 100_000,
        });

        expect(open).toBe("");
        expect(posOf(100_000)).toBe(goalAt);
        expect(placeOf(goalAt).y).toBe(stations.at(-1)?.y);
    });

    test("without a run there is only the way to the goal", () => {
        const { stations, posOf } = climb({ stops: [], goal: 100, reached: [] });

        expect(stations.map(({ at }) => at)).toEqual([0, 10, 25, 50, 75, 100]);
        expect(stations.every(({ day }) => day === null)).toBe(true);
        expect(posOf(0)).toBeLessThan(1);
    });
});
