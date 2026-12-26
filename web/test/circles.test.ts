import { describe, expect, test } from "vitest";

import { type Circle, circlesOf, FIRST, LAST } from "../src/screens/share/circles";

const MANY = 16;
const digitsOf = (circles: readonly Circle[]): number[] => circles.flat().filter((pos) => pos !== null);
const COUNTS = [1, 2, 5, 14, 27, 47, 48, 49, 60, 99, 100, 412, 1612, 9400, 60_000, 100_000, 250_000];

describe("the circles behind a shared picture", () => {
    test("every digit on them was typed, in order, up to the last one", () => {
        for (const typed of COUNTS) {
            const digits = digitsOf(circlesOf(MANY, typed, 0));
            const from = typed - digits.length + 1;

            expect(from).toBeGreaterThan(0);
            expect(digits).toEqual(digits.map((_, i) => from + i));
        }
    });

    test("a few digits are all there", () => {
        for (const typed of [1, 14, 27, 47]) {
            expect(digitsOf(circlesOf(MANY, typed, 0))).toHaveLength(typed);
        }
    });

    test("more digits never look like less", () => {
        const seen = Array.from({ length: 3000 }, (_, i) => {
            const circles = circlesOf(MANY, (i + 1) * 7, 0).slice(FIRST - 1);

            return digitsOf(circles).length;
        });

        expect(seen).toEqual([...seen].sort((a, b) => a - b));
    });

    test("a circle that isn't full is the same on both sides", () => {
        for (const typed of COUNTS) {
            for (const circle of circlesOf(MANY, typed, 0)) {
                const others = circle.slice(1).map((pos) => pos !== null);

                expect([...others].reverse()).toEqual(others);
            }
        }
    });

    test("there is always more to come", () => {
        expect(circlesOf(MANY, 1_000_000, 0)[LAST]).toContain(null);
        expect(circlesOf(MANY, null, 1)[LAST]).toContain(null);
    });

    test("what has no digits fills them by how much it is", () => {
        const seen = [0, 0.2, 0.5, 0.8, 1].map(
            (progress) => digitsOf(circlesOf(MANY, null, progress)).length,
        );

        expect(seen).toEqual([...seen].sort((a, b) => a - b));
        expect(new Set(seen).size).toBe(seen.length);
    });
});
