import { describe, expect, test } from "vitest";

import {
    closeInterrupted,
    createPiDigits,
    endSession,
    LOCK_MS,
    press,
    type Session,
    startSession,
} from "../src";

const pi = createPiDigits("14159265358979323846");
const ranked = (): Session => startSession({ id: "r1", mode: "ranked", from: 1, to: null, lives: 3 });
/** Types a string, one key every 100 ms from `at`. */
const type = (s: Session, keys: string, at = 1000): Session =>
    [...keys].reduce((now, key, i) => press(now, pi, Number(key), at + i * 100).session, s);

describe("typing", () => {
    test("the clock starts on the first key", () => {
        expect(ranked().startedAt).toBeNull();
        expect(type(ranked(), "1", 5000).startedAt).toBe(5000);
    });

    test("right keys move on and a wrong one stays, costs a life and locks for a moment", () => {
        const slipped = press(type(ranked(), "14"), pi, 9, 2000);

        expect(slipped.effect).toBe("wrong");
        expect(slipped.session).toMatchObject({ reached: 2, slips: [3], lives: 2, endedAt: null });
        expect(press(slipped.session, pi, 1, 2000 + LOCK_MS - 1).effect).toBe("ignored");
        expect(press(slipped.session, pi, 1, 2000 + LOCK_MS)).toMatchObject({
            effect: "right",
            session: { reached: 3 },
        });
    });

    test("a key ignored during the lock changes nothing", () => {
        const slipped = press(ranked(), pi, 9, 1000).session;

        expect(press(slipped, pi, 9, 1100).session).toBe(slipped);
    });

    test("the third slip ends a ranked run at the digits typed", () => {
        let s = type(ranked(), "141");

        for (const at of [2000, 3000, 4000]) {
            s = press(s, pi, 0, at).session;
        }

        expect(s).toMatchObject({ reached: 3, slips: [4, 4, 4], lives: 0, endedAt: 4000 });
        expect(press(s, pi, 5, 9000).effect).toBe("ignored");
    });

    test("without lives a slip never ends it", () => {
        let s = startSession({ id: "p", mode: "practice", from: 5, to: 6, lives: null });

        for (let i = 0; i < 9; i++) {
            s = press(s, pi, 0, i * 1000).session;
        }

        expect(s.endedAt).toBeNull();
        expect(type(s, "92", 20_000)).toMatchObject({ reached: 6, endedAt: 20_100 });
    });

    test("it ends at the last digit of pi there is", () => {
        expect(type(ranked(), "14159265358979323846")).toMatchObject({ reached: 20, endedAt: 2900 });
    });

    test("every hundred digits leaves a split", () => {
        const long = createPiDigits("1".repeat(250));
        let s = ranked();

        for (let i = 0; i < 230; i++) {
            s = press(s, long, 1, 1000 + i * 10).session;
        }

        // The first hundred is timed from the first key, which types a digit itself.
        expect(s.splits).toEqual([990, 1000]);
    });

    test("ending by hand keeps the distance, and ending twice changes nothing", () => {
        const ended = endSession(type(ranked(), "1415"), 3000);

        expect(ended).toMatchObject({ reached: 4, endedAt: 3000 });
        expect(endSession(ended, 9000)).toBe(ended);
    });

    test("a session found after a crash keeps its digits but not its time", () => {
        expect(closeInterrupted(type(ranked(), "1415"))).toMatchObject({
            reached: 4,
            timed: false,
            endedAt: 1300,
        });
    });

    test("positions outside pi are refused", () => {
        expect(() => startSession({ id: "x", mode: "practice", from: 0, to: null, lives: null })).toThrow(
            RangeError,
        );
        expect(() => startSession({ id: "x", mode: "practice", from: 9, to: 8, lives: null })).toThrow(
            RangeError,
        );
    });
});
