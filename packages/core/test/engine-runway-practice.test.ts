import { describe, expect, test } from "vitest";

import { createRun, step } from "../src/run/engine";
import type { RunAction, RunState } from "../src/run/types";
import { pi, practiceConfig, rankedConfig } from "./helpers";

// pi digits: 1 4 1 5 9 2 6 5 3 5 ...

function apply(state: RunState, actions: RunAction[]): RunState {
    return actions.reduce((s, a) => step(pi, s, a), state);
}

const d = (digit: number, t = 1): RunAction => ({ type: "digit", digit, t });
const backspace = (t = 1): RunAction => ({ type: "backspace", t });
const submit = (t = 1): RunAction => ({ type: "submit", t });

describe("runway input", () => {
    test("digits buffer until submit; backspace pops the buffer", () => {
        let s = apply(createRun(rankedConfig({ inputStyle: "runway" })), [d(1), d(4), d(9), backspace()]);

        expect(s.buffer).toEqual([1, 4]);
        expect(s.cursor).toBe(1);

        s = step(pi, s, submit());

        expect(s.cursor).toBe(3);
        expect(s.correctCount).toBe(2);
        expect(s.buffer).toEqual([]);
    });

    test("with lives: correct prefix accepted, first error costs a life, rest discarded", () => {
        const s = apply(createRun(rankedConfig({ inputStyle: "runway" })), [
            d(1),
            d(4),
            d(7),
            d(5),
            submit(),
        ]);

        expect(s.cursor).toBe(3);
        expect(s.livesLeft).toBe(2);
        expect(s.mistakes).toEqual([3]);
        expect(s.buffer).toEqual([]);
        expect(s.lockedUntil).toBe(0);
    });

    test("submit with an empty buffer is a no-op", () => {
        const s = apply(createRun(rankedConfig({ inputStyle: "runway" })), [d(1), submit()]);

        expect(step(pi, s, submit(2))).toBe(s);
    });

    test("with lives: backspace with an empty buffer does nothing", () => {
        const s = apply(createRun(rankedConfig({ inputStyle: "runway" })), [d(1), submit(), backspace()]);

        expect(s.cursor).toBe(2);
        expect(s.correctCount).toBe(1);
    });
});

describe("practice (no lives)", () => {
    test("classic: wrong digits are committed and flagged, cursor advances", () => {
        const s = apply(createRun(practiceConfig()), [d(1), d(7)]);

        expect(s.entries.map((e) => [e.pos, e.correct])).toEqual([
            [1, true],
            [2, false],
        ]);
        expect(s.cursor).toBe(3);
        expect(s.wrongCount).toBe(1);
        expect(s.mistakes).toEqual([2]);
        expect(s.events.some((e) => e.type === "lifeLost")).toBe(false);
        expect(s.lockedUntil).toBe(0);
    });

    test("classic: backspace removes the last entry and keeps attempt counts", () => {
        let s = apply(createRun(practiceConfig()), [d(1), d(7), backspace()]);

        expect(s.cursor).toBe(2);
        expect(s.entries).toHaveLength(1);
        expect(s.wrongCount).toBe(1);
        expect(s.mistakes).toEqual([2]);

        s = step(pi, s, backspace());

        expect(s.cursor).toBe(1);
        expect(s.correctCount).toBe(0);
    });

    test("backspace at the start position is a no-op", () => {
        const s = createRun(practiceConfig({ startDigit: 50 }));

        expect(step(pi, s, backspace())).toBe(s);
    });

    test("runway: submit commits all buffered digits flagged; backspace with empty buffer removes the last entry", () => {
        let s = apply(createRun(practiceConfig({ inputStyle: "runway" })), [d(1), d(7), d(1), submit()]);

        expect(s.entries.map((e) => e.correct)).toEqual([true, false, true]);
        expect(s.cursor).toBe(4);
        expect(s.correctCount).toBe(2);

        s = step(pi, s, backspace());

        expect(s.cursor).toBe(3);
        expect(s.correctCount).toBe(1);
    });

    test("startDigit 3201 begins at cursor 3201", () => {
        const s = apply(createRun(practiceConfig({ startDigit: 3201 })), [d(pi.at(3201))]);

        expect(s.entries[0]).toMatchObject({ pos: 3201, correct: true });
        expect(s.cursor).toBe(3202);
    });

    test("practice ends with reachedEnd at endDigit", () => {
        const s = apply(createRun(practiceConfig({ endDigit: 2 })), [d(1), d(0)]);

        expect(s.events.at(-1)).toMatchObject({ type: "ended", reason: "reachedEnd" });
    });

    test("a milestone does not fire again after backspacing across it", () => {
        let s = createRun(practiceConfig());

        for (const ch of pi.slice(1, 20)) {
            s = step(pi, s, d(Number(ch)));
        }

        s = apply(s, [backspace(), d(pi.at(20))]);

        expect(s.events.filter((e) => e.type === "milestone")).toHaveLength(1);
    });
});
