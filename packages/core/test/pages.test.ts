import { describe, expect, test } from "vitest";

import {
    lastUnlockedPage,
    learningFrontier,
    pageChunks,
    pageDigitRange,
    pageOfChunk,
    unlockDigitsFor,
} from "../src/chunks/pages";

describe("learn pages", () => {
    test("finds the first gap in completed chunks", () => {
        expect(learningFrontier(new Set())).toBe(1);
        expect(learningFrontier(new Set([1, 2, 4]))).toBe(3);
        expect(learningFrontier(new Set([1, 2, 3, 4]))).toBe(5);
        expect(learningFrontier(new Set(Array.from({ length: 1000 }, (_, i) => i + 1)))).toBeNull();
    });

    test("a page holds ten chunks", () => {
        expect(pageOfChunk(1)).toBe(1);
        expect(pageOfChunk(10)).toBe(1);
        expect(pageOfChunk(11)).toBe(2);
        expect(pageChunks(2)).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    });

    test("a page covers 1,000 digits", () => {
        expect(pageDigitRange(1)).toEqual({ from: 1, to: 1000 });
        expect(pageDigitRange(3)).toEqual({ from: 2001, to: 3000 });
    });

    test("the best and the frontier each unlock their page", () => {
        expect(lastUnlockedPage(0, 1)).toBe(1);
        expect(lastUnlockedPage(1000, 1)).toBe(1);
        expect(lastUnlockedPage(1001, 1)).toBe(2);
        expect(lastUnlockedPage(50, 25)).toBe(3);
    });

    test("pages stop at 100", () => {
        expect(lastUnlockedPage(999_999, 1)).toBe(100);
        expect(lastUnlockedPage(0, 2000)).toBe(100);
    });

    test("the next page unlocks one digit past the last unlocked page", () => {
        expect(unlockDigitsFor(3)).toBe(3001);
    });
});
