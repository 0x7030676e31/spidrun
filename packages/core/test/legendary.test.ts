import { describe, expect, test } from "vitest";

import { foldChunkProgress } from "../src/chunks/chunks";
import {
    LEGENDARY_MAX_DURATION_MS,
    legendaryChunks,
    legendaryOutcome,
    legendaryRunConfig,
} from "../src/chunks/legendary";
import type { RunRecord } from "../src/run/types";

function attempt(overrides: Partial<RunRecord> = {}): RunRecord {
    return {
        mode: "legendary",
        inputStyle: "classic",
        startDigit: 201,
        endPos: 300,
        digits: 100,
        livesLeft: 1,
        durationMs: 49_000,
        splits: [],
        mistakes: [],
        chunkTarget: 3,
        threshold: null,
        challengePassed: null,
        localDay: "2026-12-11",
        createdAt: 1000,
        ...overrides,
    };
}

describe("legendary", () => {
    test("a chunk's legendary run has one life, no lockout and 50 seconds", () => {
        expect(legendaryRunConfig({ chunk: 3, inputStyle: "runway" })).toEqual({
            mode: "legendary",
            inputStyle: "runway",
            startDigit: 201,
            endDigit: 300,
            lives: 1,
            lockoutMs: 0,
            idleTimeoutMs: null,
            maxDurationMs: 50_000,
            chunkTarget: 3,
        });
        expect(LEGENDARY_MAX_DURATION_MS).toBe(50_000);
    });

    test("all 100 digits with no mistake within 50 seconds pass", () => {
        expect(legendaryOutcome(attempt())).toEqual({ kind: "passed" });
        expect(legendaryOutcome(attempt({ durationMs: 50_000 }))).toEqual({ kind: "passed" });
    });

    test("a wrong digit fails at its place inside the chunk", () => {
        expect(legendaryOutcome(attempt({ digits: 44, endPos: 245, mistakes: [245], livesLeft: 0 }))).toEqual(
            {
                kind: "wrong",
                at: 45,
            },
        );
    });

    test("running out of the 50 seconds fails as out of time", () => {
        expect(legendaryOutcome(attempt({ digits: 60, endPos: 260, durationMs: 50_000 }))).toEqual({
            kind: "timeLimit",
            digits: 60,
        });
    });

    test("stopping early is a quit", () => {
        expect(legendaryOutcome(attempt({ digits: 30, endPos: 230, durationMs: 10_000 }))).toEqual({
            kind: "quit",
            digits: 30,
        });
    });

    test("only chunks with a passing legendary run are legendary", () => {
        const runs = [
            attempt(),
            attempt({ chunkTarget: 4, startDigit: 301, endPos: 310, digits: 9, mistakes: [310] }),
            attempt({ mode: "learn", chunkTarget: 5, startDigit: 401, endPos: 500 }),
        ];

        expect(legendaryChunks(runs)).toEqual(new Set([3]));
    });

    test("a legendary run marks its chunk as practiced without touching the groups", () => {
        const doc = foldChunkProgress(
            [attempt({ chunkTarget: 2, startDigit: 101, endPos: 200 })],
            new Map(),
        ).get(2);

        expect(doc?.lastPracticedAt).toBe(1000);
        expect(doc?.groups.every((g) => g.cleanStreak === 0 && !g.mastered)).toBe(true);
    });
});
