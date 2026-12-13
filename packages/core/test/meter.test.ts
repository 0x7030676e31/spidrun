import { describe, expect, test } from "vitest";

import { createRun, step } from "../src/run/engine";
import {
    isMeterMilestone,
    meterAt,
    meterEmptiesAt,
    noMercyDrain,
    noMercyMultiplier,
    noMercyXp,
} from "../src/run/meter";
import type { RunState } from "../src/run/types";
import { noMercyRunConfig, practiceRunConfig } from "../src/settings/settings";
import { pi } from "./helpers";

function typeCorrect(state: RunState, count: number, t: number): RunState {
    let s = state;

    for (let i = 0; i < count; i++) {
        s = step(pi, s, { type: "digit", digit: pi.at(s.cursor + s.buffer.length), t });
    }

    return s;
}

describe("no mercy numbers", () => {
    test("the drain grows smoothly over the first 500 digits, then stays at 25% a second", () => {
        expect(noMercyDrain(0)).toBeCloseTo(0.1);
        expect(noMercyDrain(250)).toBeCloseTo(0.175);
        expect(noMercyDrain(500)).toBeCloseTo(0.25);
        expect(noMercyDrain(5000)).toBeCloseTo(0.25);
    });

    test("the multiplier steps up at 100, 500 and 1000", () => {
        expect(noMercyMultiplier(99)).toBe(1);
        expect(noMercyMultiplier(100)).toBe(1.5);
        expect(noMercyMultiplier(499)).toBe(1.5);
        expect(noMercyMultiplier(500)).toBe(2);
        expect(noMercyMultiplier(1000)).toBe(3);
        expect(noMercyMultiplier(4000)).toBe(3);
    });

    test("each digit earns XP at the multiplier it was typed at", () => {
        expect(noMercyXp(99)).toBe(99);
        expect(noMercyXp(100)).toBe(100);
        expect(noMercyXp(500)).toBe(701);
    });

    test("milestones fall at 100, 500 and every 1000", () => {
        for (const n of [100, 500, 1000, 2000, 3000]) {
            expect(isMeterMilestone(n)).toBe(true);
        }

        for (const n of [99, 600, 1500]) {
            expect(isMeterMilestone(n)).toBe(false);
        }
    });
});

describe("the no mercy meter", () => {
    test("starts full and drains from the first digit", () => {
        const s = typeCorrect(createRun(noMercyRunConfig({ inputStyle: "classic" })), 1, 1000);

        expect(meterAt(createRun(noMercyRunConfig({ inputStyle: "classic" })), 0)).toBe(1);
        expect(meterAt(s, 1000)).toBe(1);
        expect(meterAt(s, 3000)).toBeCloseTo(0.8, 3);
    });

    test("ends at the moment the meter empties", () => {
        const s = typeCorrect(createRun(noMercyRunConfig({ inputStyle: "classic" })), 1, 0);
        const empty = meterEmptiesAt(s);

        expect(empty).toBeCloseTo(10_000, -1);

        const ended = step(pi, s, { type: "tick", t: 60_000 });

        expect(ended.endedAt).toBe(empty);
        expect(ended.events.at(-1)).toMatchObject({ type: "ended", reason: "drained" });
    });

    test("a wrong digit ends the run", () => {
        const s = step(pi, createRun(noMercyRunConfig({ inputStyle: "classic" })), {
            type: "digit",
            digit: (pi.at(1) + 1) % 10,
            t: 0,
        });

        expect(s.endedAt).toBe(0);
        expect(s.events.at(-1)).toMatchObject({ type: "ended", reason: "outOfLives" });
    });

    test("refills at a milestone crossed by one submit", () => {
        let s = createRun(noMercyRunConfig({ inputStyle: "runway" }));
        s = typeCorrect(s, 98, 0);
        s = step(pi, s, { type: "submit", t: 0 });
        s = typeCorrect(s, 4, 5000);

        expect(meterAt(s, 5000)).toBeLessThan(0.5);

        s = step(pi, s, { type: "submit", t: 5000 });

        expect(s.correctCount).toBe(102);
        expect(meterAt(s, 5000)).toBe(1);
    });

    test("reads none of the run's past digits to find the meter", () => {
        let s = createRun(noMercyRunConfig({ inputStyle: "classic" }));

        for (let i = 0; i < 12; i++) {
            s = typeCorrect(s, 100, i * 2000);
        }

        let reads = 0;
        const counted = new Proxy(s.entries, {
            get(target, key, receiver) {
                reads++;

                return Reflect.get(target, key, receiver);
            },
        });
        const watched: RunState = { ...s, entries: counted };

        expect(meterAt(watched, 23_000)).toBe(meterAt(s, 23_000));
        expect(meterEmptiesAt(watched)).toBe(meterEmptiesAt(s));
        expect(reads).toBe(0);
    });

    test("follows a backspace that takes back a correct digit", () => {
        const config = practiceRunConfig({
            mode: "practice",
            inputStyle: "classic",
            startDigit: 1,
            endDigit: null,
            chunkTarget: null,
        });
        let typed = typeCorrect(createRun(config), 1, 0);
        typed = typeCorrect(typed, 1, 1000);
        const twice = typed;
        typed = typeCorrect(typed, 1, 2000);
        typed = step(pi, typed, { type: "backspace", t: 2500 });

        expect(typed.correctCount).toBe(2);
        expect(meterAt(typed, 4000)).toBe(meterAt(twice, 4000));
        expect(meterEmptiesAt(typed)).toBe(meterEmptiesAt(twice));
    });
});
