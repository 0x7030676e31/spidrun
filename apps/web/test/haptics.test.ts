import { describe, expect, it } from "vitest";

import { pulses } from "../src/lib/haptics";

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
