import { describe, expect, test } from "vitest";

import { createRun, step } from "../src/run/engine";
import { milestoneTier } from "../src/run/milestones";
import type { RunState } from "../src/run/types";
import { pi, rankedConfig } from "./helpers";

// pi digits: 1 4 1 5 9 2 6 5 3 5 ...

function typeDigits(state: RunState, digits: string, t0: number, dt: number): RunState {
    let s = state;

    for (let i = 0; i < digits.length; i++) {
        s = step(pi, s, { type: "digit", digit: Number(digits[i]), t: t0 + i * dt });
    }

    return s;
}

describe("classic input with lives", () => {
    test("correct digits advance the cursor and set startedAt on the first digit", () => {
        let s = createRun(rankedConfig());
        s = step(pi, s, { type: "digit", digit: 1, t: 1000 });
        s = step(pi, s, { type: "digit", digit: 4, t: 1200 });

        expect(s.cursor).toBe(3);
        expect(s.correctCount).toBe(2);
        expect(s.startedAt).toBe(1000);
        expect(s.lastInputAt).toBe(1200);
    });

    test("a wrong digit costs a life, keeps the cursor, records the mistake and locks", () => {
        const s = step(pi, createRun(rankedConfig()), { type: "digit", digit: 7, t: 1000 });

        expect(s.livesLeft).toBe(2);
        expect(s.cursor).toBe(1);
        expect(s.mistakes).toEqual([1]);
        expect(s.wrongCount).toBe(1);
        expect(s.lockedUntil).toBe(1800);
        expect(s.events.map((e) => e.type)).toEqual(["wrong", "lifeLost"]);
    });

    test("taps during the lockout are ignored entirely", () => {
        let s = step(pi, createRun(rankedConfig()), { type: "digit", digit: 7, t: 1000 });
        const eventsBefore = s.events.length;

        s = step(pi, s, { type: "digit", digit: 7, t: 1500 });

        expect(s.livesLeft).toBe(2);
        expect(s.wrongCount).toBe(1);
        expect(s.events).toHaveLength(eventsBefore);

        s = step(pi, s, { type: "digit", digit: 1, t: 1800 });

        expect(s.cursor).toBe(2);
    });

    test("losing the third life ends the run", () => {
        let s = createRun(rankedConfig({ lockoutMs: 0 }));

        for (const t of [1, 2, 3]) {
            s = step(pi, s, { type: "digit", digit: 0, t });
        }

        expect(s.livesLeft).toBe(0);
        expect(s.endedAt).toBe(3);
        expect(s.events.at(-1)).toMatchObject({ type: "ended", reason: "outOfLives" });
        expect(step(pi, s, { type: "digit", digit: 1, t: 4 })).toBe(s);
    });

    test("backspace is a no-op with lives", () => {
        let s = step(pi, createRun(rankedConfig()), { type: "digit", digit: 1, t: 1 });
        s = step(pi, s, { type: "backspace", t: 2 });

        expect(s.cursor).toBe(2);
        expect(s.correctCount).toBe(1);
    });

    test("typing digit endDigit ends with reachedEnd", () => {
        let s = createRun(rankedConfig({ endDigit: 2 }));
        s = step(pi, s, { type: "digit", digit: 1, t: 1 });
        s = step(pi, s, { type: "digit", digit: 4, t: 2 });

        expect(s.endedAt).toBe(2);
        expect(s.events.at(-1)).toMatchObject({ type: "ended", reason: "reachedEnd" });
    });

    test("typing the last available digit of pi ends with reachedEnd", () => {
        let s = createRun(rankedConfig({ startDigit: pi.length }));
        s = step(pi, s, { type: "digit", digit: pi.at(pi.length), t: 1 });

        expect(s.events.at(-1)).toMatchObject({ type: "ended", reason: "reachedEnd" });
    });

    test("quit ends the run", () => {
        let s = step(pi, createRun(rankedConfig()), { type: "digit", digit: 1, t: 1 });
        s = step(pi, s, { type: "quit", t: 50 });

        expect(s.endedAt).toBe(50);
        expect(s.events.at(-1)).toMatchObject({ type: "ended", reason: "quit" });
    });
});

describe("timeouts", () => {
    test("idle: a tick past the idle timeout ends the run at the last input time", () => {
        let s = step(pi, createRun(rankedConfig()), { type: "digit", digit: 1, t: 1000 });

        s = step(pi, s, { type: "tick", t: 1000 + 299_999 });
        expect(s.endedAt).toBeNull();

        s = step(pi, s, { type: "tick", t: 1000 + 300_000 });
        expect(s.endedAt).toBe(1000);
        expect(s.events.at(-1)).toMatchObject({ type: "ended", reason: "idle" });
    });

    test("ticks before the first digit never end a run", () => {
        const s = createRun(rankedConfig());

        expect(step(pi, s, { type: "tick", t: 10_000_000 })).toBe(s);
    });

    test("timeLimit: a tick at startedAt + maxDurationMs ends the run", () => {
        let s = createRun(rankedConfig({ maxDurationMs: 10_000, idleTimeoutMs: null }));
        s = typeDigits(s, "14159", 0, 1000);
        s = step(pi, s, { type: "tick", t: 9_999 });
        expect(s.endedAt).toBeNull();

        s = step(pi, s, { type: "tick", t: 10_000 });
        expect(s.endedAt).toBe(10_000);
        expect(s.events.at(-1)).toMatchObject({ type: "ended", reason: "timeLimit" });
    });

    test("a digit arriving after the idle deadline ends the run as idle and is not counted", () => {
        let s = step(pi, createRun(rankedConfig()), { type: "digit", digit: 1, t: 1000 });
        s = step(pi, s, { type: "digit", digit: 4, t: 1000 + 300_000 });

        expect(s.correctCount).toBe(1);
        expect(s.endedAt).toBe(1000);
        expect(s.events.at(-1)).toMatchObject({ type: "ended", reason: "idle" });
    });
});

describe("milestones and splits", () => {
    test("milestoneTier", () => {
        expect([19, 20, 40, 100, 500, 1000, 1500, 2000].map(milestoneTier)).toEqual([
            null,
            20,
            20,
            100,
            500,
            1000,
            500,
            1000,
        ]);
    });

    test("milestone and split events fire at 20 and 100 correct digits from digit 1", () => {
        const s = typeDigits(createRun(rankedConfig()), pi.slice(1, 100), 1000, 100);
        const milestones = s.events.filter((e) => e.type === "milestone");

        expect(milestones.map((e) => [e.count, e.tier])).toEqual([
            [20, 20],
            [40, 20],
            [60, 20],
            [80, 20],
            [100, 100],
        ]);
        expect(s.splits).toEqual([9900]);
        expect(s.events.filter((e) => e.type === "split")).toHaveLength(1);
    });
});
