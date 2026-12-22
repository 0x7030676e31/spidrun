import { describe, expect, test } from "vitest";

import { fillsBetween, gemFor, levelAt } from "../src";

describe("the way from one level to another", () => {
    const fills = (from: number, to: number) =>
        fillsBetween(levelAt(from), levelAt(to)).map((fill) => [fill.level, fill.from, fill.to, fill.needs]);

    test("one bar for each level passed, and what is left over in the last", () => {
        expect(fills(100, 160)).toEqual([[1, 100, 160, 400]]);
        expect(fills(100, 900)).toEqual([
            [1, 100, 400, 400],
            [2, 0, 450, 450],
            [3, 0, 50, 500],
        ]);
    });

    test("landing exactly on a level leaves an empty bar out, and so does nothing at all", () => {
        expect(fills(0, 400)).toEqual([[1, 0, 400, 400]]);
        expect(fills(70, 70)).toEqual([]);
    });

    test("they add up to what was earned", () => {
        const sum = fillsBetween(levelAt(1234), levelAt(98_765)).reduce(
            (all, fill) => all + fill.to - fill.from,
            0,
        );

        expect(sum).toBe(98_765 - 1234);
    });
});

test.each([
    [1, 0, 0, false],
    [9, 0, 0, false],
    [10, 0, 1, false],
    [99, 0, 9, false],
    [100, 1, 0, false],
    [999, 9, 9, false],
    [1000, 10, 0, true],
    [1100, 8, 0, true],
])("level %i has cut %i and color %i", (level, cut, color, opal) => {
    expect(gemFor(level)).toEqual({ cut, color, opal });
});
