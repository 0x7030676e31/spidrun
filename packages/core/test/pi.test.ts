import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

import { computePiDigits } from "../src/pi/compute";
import { createPiDigits } from "../src/pi/digits";

const FIRST_50 = "14159265358979323846264338327950288419716939937510";
const DATA_PATH = fileURLToPath(new URL("../data/pi-100k.txt", import.meta.url));

describe("computePiDigits", () => {
    test("machin, stormer and chudnovsky give the known first 50 digits", () => {
        expect(computePiDigits(50, "machin")).toBe(FIRST_50);
        expect(computePiDigits(50, "stormer")).toBe(FIRST_50);
        expect(computePiDigits(50, "chudnovsky")).toBe(FIRST_50);
    });

    test("formulas agree at 2000 digits", () => {
        const machin = computePiDigits(2000, "machin");

        expect(computePiDigits(2000, "stormer")).toBe(machin);
        expect(computePiDigits(2000, "chudnovsky")).toBe(machin);
    });
});

describe("bundled data", () => {
    test("100k digits, known start, Feynman point at 762–767", () => {
        const pi = createPiDigits(readFileSync(DATA_PATH, "utf8"));

        expect(pi.length).toBe(100_000);
        expect(pi.slice(1, 50)).toBe(FIRST_50);
        expect(pi.slice(762, 767)).toBe("999999");
        expect(pi.at(1)).toBe(1);
        expect(pi.at(2)).toBe(4);
    });

    test("the whole bundled file matches an independent Chudnovsky computation", () => {
        const text = readFileSync(DATA_PATH, "utf8");

        expect(computePiDigits(100_000, "chudnovsky")).toBe(text);
    }, 120_000);
});

describe("createPiDigits", () => {
    test("out of range throws", () => {
        const pi = createPiDigits("1415");

        expect(() => pi.at(0)).toThrow(RangeError);
        expect(() => pi.at(5)).toThrow(RangeError);
        expect(() => pi.slice(3, 5)).toThrow(RangeError);
    });

    test("rejects non-digit text", () => {
        expect(() => createPiDigits("14a5")).toThrow();
    });
});
