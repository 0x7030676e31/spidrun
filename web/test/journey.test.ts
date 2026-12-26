import { describe, expect, test } from "vitest";

import { wayOf } from "../src/screens/journey/world";

const stops = [22, 41, 130, 700, 1390, 1612].map((at, i) => ({ day: `2026-12-0${i + 1}`, at }));
const way = (over: Partial<Parameters<typeof wayOf>[0]> = {}) =>
    wayOf({ stops, goal: 2500, reached: [100, 500], learned: 1775, ...over });

describe("the road to the goal", () => {
    test("goes on from stop to stop and ends at the goal", () => {
        const { stops: own, goalX, width, xOf } = way();
        const xs = own.map(({ x }) => x);

        expect(xs).toEqual([...xs].sort((a, b) => a - b));
        expect(own.map(({ at }) => xOf(at))).toEqual(xs);
        expect(xOf(2500)).toBe(goalX);
        expect(goalX).toBeGreaterThan(xs.at(-1) ?? 0);
        expect(width - (goalX ?? 0)).toBeLessThan(120);
    });

    test("a run between two stops is between them", () => {
        const { xOf } = way();

        expect(xOf(1000)).toBeGreaterThan(xOf(700));
        expect(xOf(1000)).toBeLessThan(xOf(1390));
        expect(xOf(0)).toBeLessThan(xOf(22));
    });

    test("reached goals have their flags where the best run went past them, this one too", () => {
        const { flags, xOf, goalX } = way({ goal: 1600 });

        expect(goalX).toBeNull();
        expect(flags.map(({ goal }) => goal)).toEqual([100, 500, 1600]);
        expect(flags.map(({ x }) => x < xOf(130))).toEqual([true, false, false]);
    });

    test("what is learned already is marked up to the goal, and has a sign if there is room", () => {
        expect(way().known).toMatchObject({ to: 1775, isSign: false });
        expect(way({ learned: 2100 }).known).toMatchObject({ to: 2100, isSign: true });
        expect(way({ learned: 9000 }).known).toMatchObject({ to: 2500, isSign: false });
        expect(way({ learned: 1600 }).known).toBeNull();
    });

    test("without a run there is only the way to the goal", () => {
        const { stops: own, goalX, flags, xOf } = way({ stops: [], goal: 100, reached: [], learned: 0 });

        expect(own).toEqual([]);
        expect(flags).toEqual([]);
        expect(xOf(0)).toBeLessThan(goalX ?? 0);
    });

    test("a year of bests is still a road one can look through", () => {
        const year = Array.from({ length: 300 }, (_, i) => ({ day: `day ${i}`, at: 20 + i * 4 }));

        expect(way({ stops: year, goal: 100_000 }).stops).toHaveLength(40);
    });
});
