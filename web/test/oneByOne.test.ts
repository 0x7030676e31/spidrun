import { describe, expect, test } from "vitest";

import { partsAt } from "../src/lib/oneByOne";

describe("parts that fill like one bar", () => {
    test("one after another, from the first to the last", () => {
        const at = (share: number) => partsAt([0.5, 0, 0, 0], [1, 1, 0.5, 0], share);

        expect(at(0)).toEqual([0.5, 0, 0, 0]);
        expect(at(0.25)).toEqual([1, 0, 0, 0]);
        expect(at(0.5)).toEqual([1, 0.5, 0, 0]);
        expect(at(1)).toEqual([1, 1, 0.5, 0]);
    });

    test("one that was full before stays full", () => {
        expect(partsAt([0, 1, 0], [1, 1, 1], 0.5)).toEqual([1, 1, 0]);
    });

    test("one that gets shorter is there at once", () => {
        expect(partsAt([1, 0], [0.5, 1], 0)).toEqual([0.5, 0]);
    });
});
