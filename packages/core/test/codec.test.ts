import { describe, expect, test } from "vitest";

import type { RunRecord } from "../src/run/types";
import { CODEC_VERSION, decodeRun, encodeRun, monthKey } from "../src/storage/codec";

const ranked: RunRecord = {
    mode: "ranked",
    inputStyle: "runway",
    startDigit: 1,
    endPos: 3200,
    digits: 3200,
    livesLeft: 1,
    durationMs: 1_923_450,
    splits: Array.from({ length: 32 }, (_, i) => (i + 1) * 60_120),
    mistakes: [3105, 812],
    chunkTarget: null,
    threshold: 1600,
    challengePassed: null,
    localDay: "2026-12-11",
    createdAt: 1_797_000_123_456,
};

const review: RunRecord = {
    mode: "review",
    inputStyle: "classic",
    startDigit: 201,
    endPos: 300,
    digits: 100,
    livesLeft: null,
    durationMs: 40_000,
    splits: [],
    mistakes: [245],
    chunkTarget: 3,
    threshold: null,
    challengePassed: null,
    localDay: "2026-12-11",
    createdAt: 1_797_000_123_456,
};

describe("codec", () => {
    test("records stored before legendary existed still decode to their mode", () => {
        expect(decodeRun("AQUAAMkByAFkoB-7l_DYBsgD6BMABAAAAfUB")).toEqual(review);
    });

    test("round-trip of a lesson record", () => {
        const lesson: RunRecord = { ...review, mode: "lesson", digits: 640 };

        expect(decodeRun(encodeRun(lesson))).toEqual(lesson);
    });

    test("round-trip of a legendary record", () => {
        const legendary: RunRecord = { ...review, mode: "legendary", livesLeft: 0 };

        expect(decodeRun(encodeRun(legendary))).toEqual(legendary);
    });

    test("round-trip of a full ranked record (mistakes come back sorted)", () => {
        expect(decodeRun(encodeRun(ranked))).toEqual({ ...ranked, mistakes: [812, 3105] });
    });

    test("round-trip at the edges: no splits, no mistakes, nulls, positions near 100000", () => {
        const edge: RunRecord = {
            mode: "practice",
            inputStyle: "classic",
            startDigit: 99_990,
            endPos: 99_989,
            digits: 0,
            livesLeft: null,
            durationMs: 0,
            splits: [],
            mistakes: [],
            chunkTarget: 1000,
            threshold: null,
            challengePassed: null,
            localDay: "2020-01-01",
            createdAt: 1_577_836_800_000,
        };

        expect(decodeRun(encodeRun(edge))).toEqual(edge);
    });

    test("round-trip of a challenge record whose last prompt ends before its first starts", () => {
        const challenge: RunRecord = {
            ...ranked,
            mode: "challenge",
            startDigit: 1400,
            endPos: 220,
            splits: [],
            livesLeft: null,
            threshold: null,
            challengePassed: true,
        };

        expect(decodeRun(encodeRun(challenge))).toEqual({ ...challenge, mistakes: [812, 3105] });
        expect(decodeRun(encodeRun({ ...challenge, challengePassed: false })).challengePassed).toBe(false);
    });

    test("a 3200-digit ranked run with 32 splits and 2 mistakes encodes to at most 200 url-safe characters", () => {
        const encoded = encodeRun(ranked);

        expect(encoded.length).toBeLessThanOrEqual(200);
        expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    });

    test("unknown version and truncated input throw", () => {
        const encoded = encodeRun(ranked);
        const bytes = Uint8Array.from(atob(encoded.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
            c.charCodeAt(0),
        );
        bytes[0] = CODEC_VERSION + 1;
        const wrongVersion = btoa(String.fromCharCode(...bytes))
            .replace(/\+/g, "-")
            .replace(/\//g, "_")
            .replace(/=+$/, "");

        expect(() => decodeRun(wrongVersion)).toThrow(/version/);
        expect(() => decodeRun(encoded.slice(0, 10))).toThrow();
    });

    test("monthKey", () => {
        expect(monthKey("2026-12-11")).toBe("2026-12");
    });
});
