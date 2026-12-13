import { describe, expect, it } from "vitest";

import { pulses, scaleVibration } from "../src/lib/haptics";

describe("scaleVibration", () => {
    it("stretches the buzzes and keeps the pauses", () => {
        expect(scaleVibration(40, 1)).toBe(20);
        expect(scaleVibration([40, 30, 40], 2)).toEqual([40, 30, 40]);
        expect(scaleVibration([40, 30, 40], 3)).toEqual([70, 30, 70]);
    });
});

describe("pulses", () => {
    it("turns one duration into one pulse", () => {
        expect(pulses(8)).toEqual([{ at: 0, ms: 8 }]);
    });

    it("plays a vibrate-pause pattern as timed pulses", () => {
        expect(pulses([40, 30, 40])).toEqual([
            { at: 0, ms: 40 },
            { at: 70, ms: 40 },
        ]);
    });
});
