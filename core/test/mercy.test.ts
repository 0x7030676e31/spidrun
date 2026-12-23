import { describe, expect, test } from "vitest";

import {
    closeInterrupted,
    createPiDigits,
    drainAt,
    endSession,
    finishSession,
    mercySetup,
    overview,
    press,
    ranOut,
    reserveAt,
    runOut,
    runsOutAt,
    type Session,
    startSession,
} from "../src";

const pi = createPiDigits("1415926535".repeat(100));
const DAY = "2026-12-22";
const mercy = (id = "m"): Session => startSession({ id, ...mercySetup() });

/** Types right digits, one every `gap` ms, the first at `at`. */
function type(session: Session, digits: number, gap: number, at = 1000): Session {
    let now = session;

    for (let i = 0; i < digits; i++) {
        now = press(now, pi, pi.at(now.reached + 1), at + i * gap).session;
    }

    return now;
}

describe("the drain", () => {
    test("goes from a tenth to 0.15 of the reserve each second over 500 digits", () => {
        expect(drainAt(0)).toBeCloseTo(0.1, 10);
        expect(drainAt(250)).toBeCloseTo(0.125, 10);
        expect(drainAt(500)).toBeCloseTo(0.15, 10);
        expect(drainAt(5000)).toBeCloseTo(0.15, 10);
    });

    test("never gets slower, and changes gently at both ends", () => {
        const steps = Array.from({ length: 500 }, (_, i) => drainAt(i + 1) - drainAt(i));

        expect(Math.min(...steps)).toBeGreaterThan(0);
        expect(steps[0]).toBeLessThan((steps[250] ?? 0) / 10);
        expect(steps[499]).toBeLessThan((steps[250] ?? 0) / 10);
    });
});

describe("the reserve", () => {
    test("is full and waits until the first key", () => {
        expect(reserveAt(mercy(), 60_000)).toBe(1);
        expect(runsOutAt(mercy())).toBeNull();
    });

    test("drains by the time that passed, however often it is looked at", () => {
        const one = type(mercy(), 1, 0);

        expect(reserveAt(one, 1000)).toBe(1);
        expect(reserveAt(one, 4000)).toBeCloseTo(0.7, 3);
        expect(reserveAt(one, 99_000)).toBe(0);
    });

    test("gains a tenth with each right digit and never more than full", () => {
        const slow = type(mercy(), 2, 4000);

        expect(reserveAt(slow, 5000)).toBeCloseTo(0.7, 3);
        expect(reserveAt(type(mercy(), 9, 100), 1800)).toBe(1);
    });

    test("is there only in No Mercy", () => {
        const other = startSession({
            id: "p",
            mode: "ranked",
            lives: 3,
            steps: [{ kind: "type", from: 1, to: null }],
        });

        expect(reserveAt(type(other, 3, 100), 90_000)).toBeNull();
        expect(runsOutAt(type(other, 3, 100))).toBeNull();
        expect(runOut(type(other, 3, 100), 90_000).endedAt).toBeNull();
    });
});

describe("how it ends", () => {
    test("one wrong key", () => {
        const s = press(type(mercy(), 3, 200), pi, 0, 2000).session;

        expect(s).toMatchObject({ reached: 3, lives: 0, endedAt: 2000 });
    });

    test("when the reserve is empty, at that moment and not when it was noticed", () => {
        const s = type(mercy(), 5, 200);
        const out = runsOutAt(s) ?? 0;

        expect(out).toBeGreaterThan(11_700);
        expect(out).toBeLessThan(11_810);
        expect(runOut(s, out - 1)).toBe(s);
        expect(runOut(s, out + 3_600_000)).toMatchObject({ endedAt: out, reached: 5, lives: 1 });
        expect(ranOut(runOut(s, out))).toBe(true);
        expect(ranOut(endSession(s, out - 1))).toBe(false);
        expect(ranOut(s)).toBe(false);
    });

    test("a key at the very moment it runs out is too late, one just before isn't", () => {
        const s = type(mercy(), 5, 200);
        const out = runsOutAt(s) ?? 0;
        const key = pi.at(6);

        expect(press(s, pi, key, out - 1)).toMatchObject({ effect: "right", session: { reached: 6 } });
        expect(press(s, pi, key, out)).toMatchObject({
            effect: "ignored",
            session: { reached: 5, endedAt: out },
        });
    });

    test("a steady pace above the drain never runs out", () => {
        expect(type(mercy(), 900, 640).endedAt).toBeNull();
        expect(type(mercy(), 900, 720).endedAt).not.toBeNull();
    });

    test("an interrupted one keeps its digits and no time", () => {
        const closed = closeInterrupted(type(mercy(), 40, 200));

        expect(finishSession({ runs: [], plans: {} }, closed, { day: DAY, at: 1 })?.run).toMatchObject({
            to: 40,
            ms: null,
            mode: "mercy",
        });
    });
});

test("it keeps its own best and recent runs, and both count for the day", () => {
    const done = (id: string, digits: number, at: number) => {
        const session = press(type(mercy(id), digits, 200), pi, 0, 1_000_000).session;
        const { run } = finishSession({ runs: [], plans: {} }, session, { day: DAY, at }) ?? {};

        return run ? [run] : [];
    };
    const seen = overview(
        [...done("late", 12, 300), ...done("early", 31, 100), ...done("mid", 20, 200)],
        DAY,
    );

    expect(seen.best).toEqual({ ranked: 0, mercy: 31 });
    expect(seen.recent).toEqual({ ranked: [], mercy: [31, 20, 12] });
    expect(seen.today.best).toBe(31);
});
