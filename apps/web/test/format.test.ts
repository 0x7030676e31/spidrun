import { describe, expect, it } from "vitest";

import { formatDuration } from "../src/lib/format";

describe("formatDuration", () => {
    it("reads in hours and whole minutes", () => {
        expect(formatDuration(0)).toBe("0 min");
        expect(formatDuration(2_700_000)).toBe("45 min");
        expect(formatDuration(10_800_000)).toBe("3 h");
        expect(formatDuration(12_000_000)).toBe("3 h 20 min");
        expect(formatDuration(119_999)).toBe("1 min");
    });
});
