import { describe, expect, test } from "vitest";

import { doneOf, hereOf, labelOf, nearOf, shareOf, stepsTo } from "../src/screens/journey/steps";

const stops = [22, 41, 130, 700].map((at, i) => ({ day: `2026-12-0${i + 1}`, at }));
const steps = (goal: number, reached: number[] = []) => stepsTo({ stops, goal, reached });
const ats = (goal: number, reached: number[] = []) => steps(goal, reached).map(({ at }) => at);

describe("the path to the goal", () => {
    test("goes from round number to round number and ends at the goal", () => {
        expect(ats(100)).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
        expect(ats(222).slice(-3)).toEqual([190, 200, 222]);
        expect(ats(7)).toEqual([7]);
    });

    test("has flags at the goal and at each goal reached before it, round or not", () => {
        const flags = steps(300, [100, 145, 900]).flatMap(({ at, flag }) => (flag ? [[at, flag]] : []));

        expect(flags).toEqual([
            [100, "old"],
            [145, "old"],
            [300, "goal"],
        ]);
    });

    test("many small goals don't put many stops between two round numbers", () => {
        const reached = Array.from({ length: 80 }, (_, i) => 1001 + i);

        expect(ats(1200, reached).slice(-4)).toEqual([1000, 1080, 1100, 1200]);
    });

    test("knows the day each number was passed first", () => {
        const days = steps(800)
            .filter(({ at }) => [20, 30, 40, 50, 130, 700, 750].includes(at))
            .map(({ day }) => day?.slice(-2) ?? null);

        expect(days).toEqual(["01", "02", "02", "03", "03", "04", null]);
    });

    test("the goals and every so many stops are larger", () => {
        const large = steps(2222, [250]).flatMap(({ at, isLarge }) => (isLarge ? [at] : []));

        expect(large).toEqual([100, 200, 250, 300, 400, 500, 1000, 2000, 2222]);
    });

    test("the player is at the first number they haven't reached, a part of the way there", () => {
        const way = steps(500);

        expect([0, 9, 10, 134, 500, 700].map((digits) => way[hereOf(way, digits)]?.at)).toEqual([
            10, 10, 20, 140, 500, 500,
        ]);
        expect([0, 134, 130, 500, 700].map((digits) => shareOf(way, digits))).toEqual([0, 0.4, 0, 1, 1]);
        expect([0, 134, 700].map((digits) => doneOf(way, digits))).toEqual([0, 13, way.length]);
    });

    test("a stop is named in as few letters as fit on it", () => {
        expect([90, 1000, 1250, 100_000].map(labelOf)).toEqual(["90", "1K", "1,250", "100K"]);
    });

    test("the profile shows the stops around the player, the goal left out", () => {
        const near = (goal: number, digits: number) => {
            const { near, isCut } = nearOf(steps(goal), digits);

            return [near.map(({ at }) => at), isCut];
        };

        expect(near(500, 0)).toEqual([[10, 20, 30], true]);
        expect(near(500, 134)).toEqual([[130, 140, 150], true]);
        expect(near(500, 480)).toEqual([[425, 450, 475], false]);
        expect(near(500, 600)).toEqual([[425, 450, 475], false]);
        expect(near(7, 0)).toEqual([[], false]);
    });
});
