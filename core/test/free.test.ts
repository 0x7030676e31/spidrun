import { describe, expect, test } from "vitest";

import {
    carryOn,
    closeInterrupted,
    createPiDigits,
    endSession,
    finishSession,
    freeSetup,
    peek,
    press,
    type Session,
    startSession,
    waits,
} from "../src";

const pi = createPiDigits("1415926535".repeat(30));
const HISTORY = { runs: [] };
const WHEN = { day: "2026-12-22", at: 1 };
const free = (after: number, aim: number | null = null): Session =>
    startSession({ id: "f", ...freeSetup({ after, aim }) });

function type(session: Session, digits: number, at = 1000): Session {
    let now = session;

    for (let i = 0; i < digits; i++) {
        now = press(now, pi, pi.at(now.reached + 1), at + i * 200).session;
    }

    return now;
}

test("it starts after the digit asked for and goes on for as long as there are digits", () => {
    expect(type(free(137), 3)).toMatchObject({ from: 138, reached: 140, lives: null, endedAt: null });
    expect(type(free(290), 10)).toMatchObject({ reached: 300, complete: true });
});

test("slips never end it and it sets no record", () => {
    let s = type(free(0), 20);

    for (let i = 0; i < 30; i++) {
        s = press(s, pi, 0, 10_000 + i * 1000).session;
    }

    const { run, before, after } = finishSession(HISTORY, endSession(s, 60_000), WHEN) ?? {};
    expect(run).toMatchObject({ mode: "practice", to: 20, goal: null, xp: 2000 });
    expect(after?.best).toEqual(before?.best);
    expect(after?.today).toEqual({ ...before?.today, digits: 20 });
    expect(after?.streak).toBe(0);
});

describe("its goal", () => {
    test("has to be past the start", () => {
        expect(() => freeSetup({ after: 100, aim: 100 })).toThrow(RangeError);
        expect(() => freeSetup({ after: 100, aim: 101 })).not.toThrow();
    });

    test("stops the typing and the clock until the player goes on, once", () => {
        const there = type(free(100, 105), 5);
        expect(there).toMatchObject({ reached: 105, paused: true, endedAt: null });
        expect(waits(there)).toBe(true);
        expect(press(there, pi, pi.at(106), 5000).effect).toBe("ignored");

        const on = carryOn(there, 1800 + 60_000);
        expect(waits(on)).toBe(false);
        const more = type(on, 2, 62_000);
        expect(more).toMatchObject({ reached: 107, paused: false });
        // Typed from 1.0 s to 1.8 s, waited for a minute, and went on 0.2 s later.
        expect(finishSession(HISTORY, endSession(more, 62_200), WHEN)?.run.ms).toBe(1200);
    });

    test("finishing there counts the time until it was reached", () => {
        const done = endSession(type(free(0, 5), 5), 90_000);

        expect(finishSession(HISTORY, done, WHEN)?.run.ms).toBe(800);
    });

    test("closing the app there keeps the digits", () => {
        const closed = closeInterrupted(type(free(0, 5), 5));

        expect(finishSession(HISTORY, closed, WHEN)?.run).toMatchObject({ to: 5, ms: null });
    });
});

test("Peek shows the player's own group where they are, and only what was seen doesn't pay", () => {
    const s = peek(type(free(97), 5), [
        [101, 104],
        [105, 110],
    ]);
    expect(s.aided).toEqual([[101, 104]]);

    const done = endSession(type(s, 6, 9000), 60_000);
    expect(finishSession(HISTORY, done, WHEN)?.run.earned).toEqual([
        [98, 100],
        [105, 108],
    ]);
});
