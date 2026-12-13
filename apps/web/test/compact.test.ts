import { describe, expect, it } from "vitest";

import { compactCount } from "../src/lib/compact";

describe("compactCount", () => {
    it("keeps numbers below ten thousand whole", () => {
        expect(compactCount(0)).toBe("0");
        expect(compactCount(9999)).toBe("9999");
    });

    it("shortens larger ones to at most five characters", () => {
        expect(compactCount(10_000)).toBe("10k");
        expect(compactCount(12_345)).toBe("12.3k");
        expect(compactCount(99_960)).toBe("100k");
        expect(compactCount(123_456)).toBe("123k");
        expect(compactCount(1_234_567)).toBe("1.2M");
    });
});
