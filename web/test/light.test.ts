import { describe, expect, it } from "vitest";

import { lightOf } from "../src/screens/run/light";

describe("the light of digits typed in a row", () => {
    it("starts at 25 digits without a slip", () => {
        expect(lightOf({ from: 1, reached: 24, slips: [] }).step).toBe(0);
        expect(lightOf({ from: 1, reached: 25, slips: [] })).toEqual({ step: 1, inRow: 25, trail: 5 });
    });

    it("counts from where the run started", () => {
        expect(lightOf({ from: 1001, reached: 1024, slips: [] }).step).toBe(0);
        expect(lightOf({ from: 1001, reached: 1050, slips: [] }).step).toBe(2);
    });

    it("goes out with a slip and counts anew from there", () => {
        expect(lightOf({ from: 1, reached: 400, slips: [401] }).step).toBe(0);
        expect(lightOf({ from: 1, reached: 425, slips: [30, 401] }).step).toBe(1);
    });

    it("never reaches back to the last slip or past one line", () => {
        for (const reached of [25, 50, 100, 250, 500, 1000, 5000]) {
            const { trail } = lightOf({ from: 1, reached, slips: [] });

            expect(trail).toBeLessThanOrEqual(Math.min(20, reached));
        }
    });
});
