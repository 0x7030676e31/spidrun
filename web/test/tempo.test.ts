import { describe, expect, it } from "vitest";

import type { Rank } from "../src/screens/result/flood";
import { type Beat, beatsOf } from "../src/screens/result/tempo";

const rankOf = (level: number): Rank | 0 => (level % 100 === 0 ? 2 : level % 10 === 0 ? 1 : 0);
const row = (from: number, many: number): Beat[] =>
    beatsOf(Array.from({ length: many }, (_, i) => ({ rank: rankOf(from + i + 1), share: 1 })));
const length = (beats: readonly Beat[]): number =>
    beats.reduce((sum, { fill, hold }) => sum + fill + hold, 0);

describe("the beat of a row of levels", () => {
    it("gives one level its whole moment", () => {
        expect(row(3, 1)).toEqual([{ fill: 2000, hold: 420, isBrief: false }]);
    });

    it("slows down evenly up to the last one", () => {
        const fills = row(3, 7).map(({ fill }) => fill);
        const slowest = fills.slice(4);

        expect(slowest).toEqual([...slowest].sort((a, b) => a - b));

        for (const [i, fill] of fills.entries()) {
            const before = fills[i - 1] ?? fill;
            expect(Math.max(fill / before, before / fill)).toBeLessThan(1.75);
        }
    });

    it("stops at a tenth and longer at a hundredth, and gives both their whole moment", () => {
        const beats = row(94, 12);
        const [tenth, hundredth] = [row(5, 12)[4], beats[5]];

        expect(tenth).toMatchObject({ hold: 1000, isBrief: false });
        expect(hundredth).toMatchObject({ hold: 1600, isBrief: false });
        expect(beats[4]).toMatchObject({ hold: 0, isBrief: true });
    });

    it.each([
        [3, 3200],
        [7, 6000],
        [30, 10_500],
        [99, 12_000],
    ])("is over in time with %i levels", (many, most) => {
        expect(length(row(1, many))).toBeLessThan(most);
    });
});
