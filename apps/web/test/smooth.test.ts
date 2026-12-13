import { describe, expect, it } from "vitest";

import { smoothToward } from "../src/lib/smooth";

describe("smoothToward", () => {
    it("moves by 1 - e^(-speed * dt) of the gap", () => {
        expect(smoothToward(0, 1, 12, 0)).toBe(0);
        expect(smoothToward(0, 1, 12, 1 / 60)).toBeCloseTo(1 - Math.exp(-0.2), 12);
    });

    it("lands in the same place however the time is split into frames", () => {
        const once = smoothToward(0.2, 0.9, 12, 1);
        const twice = smoothToward(smoothToward(0.2, 0.9, 12, 0.5), 0.9, 12, 0.5);

        expect(once).toBeCloseTo(twice, 9);
    });

    it("never overshoots, even after a long frame", () => {
        expect(smoothToward(0, 1, 12, 1000)).toBeLessThanOrEqual(1);
        expect(smoothToward(1, 0, 12, 1000)).toBeGreaterThanOrEqual(0);
    });
});
