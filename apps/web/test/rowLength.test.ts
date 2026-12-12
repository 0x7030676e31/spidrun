import { describe, expect, it } from "vitest";

import { digitsPerRow } from "../src/lib/rowLength";

describe("digitsPerRow", () => {
    it("fits whole groups after the label gutter, up to 100 digits", () => {
        expect(digitsPerRow(1000, 10, 10)).toBe(80);
        expect(digitsPerRow(5000, 10, 10)).toBe(100);
        expect(digitsPerRow(100, 10, 10)).toBe(10);
        expect(digitsPerRow(0, 10, 20)).toBe(20);
    });
});
