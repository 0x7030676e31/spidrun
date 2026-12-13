import { describe, expect, test } from "vitest";

import * as core from "../src/index";
import { keypadGrid, patternPath, scrambledGrid } from "../src/keypad/keypad";
import { mulberry32 } from "../src/util/rng";

describe("keypad", () => {
    test("phone vs calculator place 1 differently", () => {
        expect(patternPath("1", keypadGrid("phone"))).toEqual([{ row: 0, col: 0 }]);
        expect(patternPath("1", keypadGrid("calculator"))).toEqual([{ row: 2, col: 0 }]);
    });

    test("patternPath maps each digit; 0 is at row 3 col 1", () => {
        expect(patternPath("1590", keypadGrid("phone"))).toEqual([
            { row: 0, col: 0 },
            { row: 1, col: 1 },
            { row: 2, col: 2 },
            { row: 3, col: 1 },
        ]);
    });

    test("scrambledGrid holds each digit 0–9 once, in the same slots, and is deterministic for a seed", () => {
        const grid = scrambledGrid(mulberry32(42));
        const digits = grid.flat().filter((d) => d !== null);
        const slots = grid.map((row) => row.map((d) => d !== null));
        const phoneSlots = keypadGrid("phone").map((row) => row.map((d) => d !== null));

        expect([...digits].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
        expect(slots).toEqual(phoneSlots);
        expect(scrambledGrid(mulberry32(42))).toEqual(grid);
    });

    test("zero sits in the middle, left or right of the bottom row; a wide zero is drawn from the middle", () => {
        expect(keypadGrid("phone", "middle")[3]).toEqual([null, 0, null]);
        expect(keypadGrid("phone", "left")[3]).toEqual([0, null, null]);
        expect(keypadGrid("calculator", "right")[3]).toEqual([null, null, 0]);
        expect(keypadGrid("phone", "wide")[3]).toEqual([null, 0, null]);
        expect(patternPath("0", keypadGrid("phone", "left"))).toEqual([{ row: 3, col: 0 }]);
    });

    test("keypadGrid returns a fresh copy each call", () => {
        const grid = keypadGrid("phone");
        (grid[0] as (number | null)[])[0] = 9;

        expect(keypadGrid("phone")[0]?.[0]).toBe(1);
    });
});

describe("index", () => {
    test("exports the public API", () => {
        const names = [
            "createPiDigits",
            "computePiDigits",
            "createRun",
            "step",
            "milestoneTier",
            "runStats",
            "recordStats",
            "compareSplits",
            "updateBestSegments",
            "toRunRecord",
            "createSequence",
            "stepSequence",
            "sequenceResult",
            "sequenceToRunRecord",
            "makePrompts",
            "dailyChallengePrompts",
            "doneThreshold",
            "summarizeDay",
            "computeStreak",
            "localDayKey",
            "dayKeyFor",
            "addDays",
            "chunkIndexOf",
            "groupsOf",
            "foldChunkProgress",
            "pickReviewChunks",
            "errorWeights",
            "goalProgress",
            "keypadGrid",
            "scrambledGrid",
            "patternPath",
            "fnv1a",
            "mulberry32",
        ];

        for (const name of names) {
            expect(typeof (core as Record<string, unknown>)[name], name).toBe("function");
        }
    });
});
