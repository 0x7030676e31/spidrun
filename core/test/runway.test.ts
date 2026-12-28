import { describe, expect, test } from "vitest";

import {
    check,
    createPiDigits,
    cursorOf,
    finishSession,
    inputFor,
    LOCK_MS,
    packRun,
    peek,
    press,
    type Session,
    type SessionSetup,
    startSession,
    takeBack,
    unpackRun,
} from "../src";

const pi = createPiDigits("14159265358979323846264338327950288419716939937510");

function begin(setup: Partial<SessionSetup> = {}): Session {
    return startSession({
        id: "a",
        mode: "ranked",
        input: "runway",
        lives: 3,
        steps: [{ kind: "type", from: 1, to: null }],
        ...setup,
    });
}

/** Types each digit 100 ms after the one before it. */
function typeAll(session: Session, digits: string, from: number): Session {
    return [...digits].reduce(
        (now, digit, i) => press(now, pi, Number(digit), from + 100 * i).session,
        session,
    );
}

const pending = (session: Session): string => session.pending.map(({ digit }) => digit).join("");

describe("typing ahead", () => {
    test("nothing counts and nothing is told before the check", () => {
        const typed = press(begin(), pi, 9, 1000);

        expect(typed.effect).toBe("held");
        expect(typed.session).toMatchObject({ reached: 0, slips: [], lives: 3, startedAt: 1000 });
        expect(cursorOf(typed.session)).toBe(2);
        expect(pending(takeBack(typed.session))).toBe("");
    });

    test("a check takes every right digit at the time it was typed", () => {
        const { session, effect } = check(typeAll(begin(), "1415", 1000), pi, 9000);

        expect(effect).toBe("right");
        expect(session).toMatchObject({ reached: 4, startedAt: 1000, lastKeyAt: 1300, pending: [] });
    });

    test("a check stops at the first wrong digit and keeps the rest", () => {
        const slipped = check(typeAll(begin(), "14259", 1000), pi, 2000);

        expect(slipped.effect).toBe("wrong");
        expect(slipped.session).toMatchObject({ reached: 2, slips: [3], lives: 2, flagged: true });
        expect(pending(slipped.session)).toBe("259");
        expect(cursorOf(slipped.session)).toBe(3);

        // The same mistake isn't paid for twice, and keys wait as after any slip.
        expect(check(slipped.session, pi, 3000).effect).toBe("ignored");
        expect(press(slipped.session, pi, 1, 2000 + LOCK_MS - 1).effect).toBe("ignored");

        const mended = press(slipped.session, pi, 1, 2500).session;
        expect(pending(mended)).toBe("159");
        expect(mended.flagged).toBe(false);
        expect(check(mended, pi, 2600).session).toMatchObject({ reached: 5, lives: 2, lastKeyAt: 2500 });
    });

    test("deleting back to the wrong digit takes it away too", () => {
        const { session } = check(typeAll(begin(), "142", 1000), pi, 2000);
        const cleared = takeBack(session);

        expect(cleared).toMatchObject({ flagged: false, pending: [] });
        expect(takeBack(cleared)).toBe(cleared);
    });

    test("the last life ends the run at the check", () => {
        const { session } = check(typeAll(begin({ lives: 1 }), "143", 1000), pi, 5000);

        expect(session).toMatchObject({ reached: 2, lives: 0, endedAt: 5000 });
    });
});

describe("where typing ahead stops", () => {
    test("at the end of a step, which is over once it's checked", () => {
        const steps = [
            { kind: "type", from: 1, to: 3 },
            { kind: "type", from: 6, to: 7 },
        ] as const;
        const full = typeAll(begin({ mode: "checkpoint", steps, lives: null }), "14159", 1000);
        expect(pending(full)).toBe("141");

        const second = check(full, pi, 2000).session;
        expect(second).toMatchObject({ step: 1, from: 6, reached: 5, pending: [] });

        const done = check(typeAll(second, "26", 3000), pi, 9000).session;
        // The wait before the last check isn't typing.
        expect(done).toMatchObject({ complete: true, endedAt: 3100 });
    });

    test("at a goal, which is asked about once it's checked", () => {
        const full = typeAll(begin({ mode: "practice", lives: null, aim: 4 }), "141592", 1000);
        expect(pending(full)).toBe("1415");
        expect(check(full, pi, 2000).session).toMatchObject({ reached: 4, paused: true });
    });
});

test("a lesson counts every checked mistake", () => {
    const lesson = begin({
        mode: "learn",
        lives: null,
        steps: [{ kind: "stage", from: 1, to: 5 }],
        groups: [[1, 5]],
    });

    expect(check(press(lesson, pi, 3, 500).session, pi, 510).session.slips).toEqual([1]);
});

describe("copying a new group", () => {
    const lesson = (): Session =>
        begin({
            mode: "learn",
            lives: null,
            steps: [
                { kind: "copy", from: 1, to: 5 },
                { kind: "stage", from: 1, to: 5 },
            ],
            groups: [[1, 5]],
        });

    test("takes each digit as it's typed, and only holds them once it's from memory", () => {
        const first = press(lesson(), pi, 1, 1000);
        expect(first.effect).toBe("right");
        expect(first.session).toMatchObject({ reached: 1, pending: [] });

        const copied = typeAll(first.session, "4159", 1100);
        expect(copied).toMatchObject({ step: 1, reached: 0, pending: [] });

        const recalled = typeAll(copied, "14", 3000);
        expect(pending(recalled)).toBe("14");
        expect(recalled.reached).toBe(0);
    });

    test("says at once that a digit is wrong, and Delete and Check have nothing to do", () => {
        const slipped = press(typeAll(lesson(), "1415", 2000), pi, 2, 2400);

        expect(slipped.effect).toBe("wrong");
        expect(slipped.session).toMatchObject({ reached: 4, slips: [5], pending: [], flagged: false });
        expect(takeBack(slipped.session)).toBe(slipped.session);
        expect(check(slipped.session, pi, 4000).effect).toBe("ignored");
        // A finger running ahead is forgiven there, as in Classic.
        expect(press(slipped.session, pi, 3, 2400 + LOCK_MS).effect).toBe("forgiven");
    });
});

test("a peek helps with the group being typed, not the one waiting for its check", () => {
    const session = begin({ mode: "practice", lives: null });
    const groups = [
        [1, 5],
        [6, 10],
    ] as const;

    expect(peek(typeAll(session, "141592", 1000), groups).aided).toEqual([[6, 10]]);
});

test("No Mercy is always Classic", () => {
    expect(inputFor("mercy", "runway")).toBe("classic");
    expect(inputFor("ranked", "runway")).toBe("runway");
    expect(() => begin({ mode: "mercy", drains: true, lives: 1 })).toThrow(RangeError);
});

test("a run remembers that it was typed ahead", () => {
    const played = { ...check(typeAll(begin(), "1415", 1000), pi, 2000).session, endedAt: 2100 };
    const run = finishSession({ runs: [] }, played, { day: "2026-12-23", at: 2100 })?.run;

    expect(run?.input).toBe("runway");
    expect(run && unpackRun("a", packRun(run))).toEqual(run);
});
