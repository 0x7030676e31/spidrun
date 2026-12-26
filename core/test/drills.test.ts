import { describe, expect, test } from "vitest";

import {
    closeInterrupted,
    createPiDigits,
    endSession,
    finishSession,
    mulberry32,
    peek,
    press,
    promptRoom,
    type Recall,
    retrySetup,
    reviewSetup,
    rightFirst,
    type SessionSetup,
    STEP_MS,
    sequenceSetup,
    startSession,
    triesOf,
} from "../src";

const pi = createPiDigits(Array.from({ length: 5000 }, (_, i) => (i * 7 + 3) % 10).join(""));
const WHEN = { day: "2026-12-22", at: 1 };
const NONE: Recall = { chunks: [], weak: [], reviews: 0, reviewed: null, kept: 0 };
const starts = (setup: { steps: readonly { from: number }[] }): number[] =>
    setup.steps.map(({ from }) => from);
const weakAt = (...positions: number[]): Recall => ({
    chunks: [],
    weak: positions.map((position) => ({ position, peeked: false })),
    reviews: 0,
    reviewed: null,
    kept: 0,
});

/** Types the whole session, with a wrong key first at each of `slips` and a Peek at each of `peeks`. */
function play(setup: SessionSetup, slips: number[] = [], peeks: number[] = [], steps = Infinity) {
    let now = 0;
    let session = startSession(setup);
    const left = [...slips];

    while (session.endedAt === null && session.step < steps) {
        now += STEP_MS + 100;
        const pos = session.reached + 1;

        if (peeks.includes(pos)) {
            session = peek(session, [[pos, pos + 4]]);
        }

        if (left.includes(pos)) {
            left.splice(left.indexOf(pos), 1);
            session = press(session, pi, (pi.at(pos) + 1) % 10, now).session;
        } else {
            session = press(session, pi, pi.at(pos), now).session;
        }
    }

    return session;
}

describe("complete the sequence", () => {
    const from = (after: number, to: number, count = 10, over = {}) =>
        sequenceSetup({ after, to, count, weak: false, recall: NONE, random: mulberry32(5), ...over });

    test("asks for ten digits at a time, all inside the range", () => {
        for (let seed = 1; seed < 60; seed++) {
            const setup = from(200, 400, 10, { random: mulberry32(seed) });

            expect(setup.steps).toHaveLength(10);

            for (const step of setup.steps) {
                expect(step.from).toBeGreaterThanOrEqual(201);
                expect(step.to).toBe(step.from + 9);
                expect(step.to).toBeLessThanOrEqual(400);
            }
        }
    });

    test("never before digit 11, since ten come first", () => {
        expect(promptRoom(0, 20)).toEqual([11, 11]);
        expect(promptRoom(0, 19)).toBeNull();
        expect(promptRoom(300, 310)).toEqual([301, 301]);
        expect(promptRoom(300, 309)).toBeNull();
        expect(() => from(0, 19)).toThrow(RangeError);
    });

    test("no digit is asked for twice while there is room", () => {
        for (let seed = 1; seed < 60; seed++) {
            const all = starts(from(0, 1000, 20, { random: mulberry32(seed) })).sort((a, b) => a - b);

            expect(all.every((at, i) => i === 0 || at - (all[i - 1] ?? 0) >= 10)).toBe(true);
        }
    });

    test("in a small range places come back, but never right away", () => {
        for (let seed = 1; seed < 60; seed++) {
            const all = starts(from(0, 21, 20, { random: mulberry32(seed) }));

            expect(new Set(all)).toEqual(new Set([11, 12]));
            expect(all.every((at, i) => at !== all[i - 1])).toBe(true);
        }

        expect(starts(from(0, 20, 5))).toEqual([11, 11, 11, 11, 11]);
    });

    test("weak places come up more, unless the player wants pure chance", () => {
        const recall = weakAt(2345, 9000);
        const near = (weak: boolean): number => {
            let hits = 0;

            for (let seed = 1; seed <= 100; seed++) {
                const setup = from(0, 5000, 5, { weak, recall, random: mulberry32(seed) });
                hits += setup.steps.some((step) => step.from <= 2345 && (step.to ?? 0) >= 2345) ? 1 : 0;
            }

            return hits;
        };

        expect(near(true)).toBeGreaterThan(75);
        expect(near(false)).toBeLessThan(10);
    });

    test("only what is right the first time and without a Peek is, and context earns nothing", () => {
        const setup = { id: "q", ...from(0, 1000, 5) };
        const [a = 0, b = 0, c = 0] = starts(setup);
        const session = play(setup, [a + 3], [b]);
        const { run } = finishSession({ runs: [] }, session, WHEN) ?? {};

        expect(session.complete).toBe(true);
        expect(triesOf(session).map(rightFirst)).toEqual([false, false, true, true, true]);
        expect(run?.earned).toContainEqual([c, c + 9]);
        expect(run?.xp).toBe((50 - 5) * 120);
        expect(run?.aided).toEqual([[b, b + 4]]);
        expect(run).toMatchObject({ mode: "sequence", learned: [], goal: null });
    });

    test("one that was left halfway isn't right yet", () => {
        const setup = { id: "q", ...from(0, 1000, 5) };
        let session = startSession(setup);
        session = press(session, pi, pi.at(session.from), 1).session;

        expect(triesOf(endSession(session, 2)).map(rightFirst)).toEqual([false]);
    });
});

describe("review", () => {
    const chunks = (...list: [chunk: number, weak?: number][]): Recall => ({
        weak: [],
        reviews: 0,
        reviewed: null,
        kept: 0,
        chunks: list.map(([chunk, weak]) => ({
            chunk,
            weak: weak === undefined ? null : { position: weak, peeked: false },
            last: "2026-12-01",
            due: "2026-12-02",
        })),
    });
    const chunkAt = (position: number): number => Math.ceil(position / 100);

    test("one whole chunk, then three short ones from those that need it most", () => {
        for (let seed = 1; seed < 60; seed++) {
            const { steps, lives } = reviewSetup({
                chunk: 7,
                recall: chunks([3, 262], [7], [9], [1], [2]),
                random: mulberry32(seed),
            });

            expect(lives).toBeNull();
            expect(steps[0]).toEqual({ kind: "type", from: 601, to: 700 });
            expect(starts({ steps: steps.slice(1) }).map(chunkAt)).toEqual([3, 9, 1]);
            expect(steps[1]?.from).toBeLessThanOrEqual(262);
            expect(steps[1]?.to).toBeGreaterThanOrEqual(262);

            for (const step of steps.slice(1)) {
                expect(step.from).toBeGreaterThanOrEqual(11);
                expect(chunkAt(step.to ?? 0)).toBe(chunkAt(step.from));
            }
        }
    });

    test("with fewer chunks the same ones give all three, at different places", () => {
        for (let seed = 1; seed < 60; seed++) {
            const two = starts(
                reviewSetup({ chunk: 1, recall: chunks([1], [2]), random: mulberry32(seed) }),
            ).slice(1);
            const one = starts(
                reviewSetup({ chunk: 1, recall: chunks([1]), random: mulberry32(seed) }),
            ).slice(1);

            expect(two.map(chunkAt)).toEqual([2, 2, 2]);
            expect(one.map(chunkAt)).toEqual([1, 1, 1]);
            expect(new Set(two).size).toBe(3);
            expect(new Set(one).size).toBe(3);
        }
    });

    test("slips and Peeks never end it, and what was typed is kept when it stops", () => {
        const setup = { id: "v", ...reviewSetup({ chunk: 2, recall: chunks([2]), random: mulberry32(1) }) };
        const slips = [130, 131, 132, 133, 134];
        expect(play(setup, slips, [150])).toMatchObject({ complete: true, slips });

        const closed = closeInterrupted(play(setup, [], [], 1));
        expect(finishSession({ runs: [] }, closed, WHEN)?.run).toMatchObject({
            clean: [[101, 200]],
            ms: null,
        });
    });

    test("going over what slipped asks for each place once, with a start before it", () => {
        expect(starts(retrySetup([642, 645, 700, 12]))).toEqual([11, 638, 696]);
        expect(retrySetup([642]).steps).toEqual([{ kind: "type", from: 638, to: 647 }]);
        expect(retrySetup(Array.from({ length: 20 }, (_, i) => 100 + 50 * i)).steps).toHaveLength(5);
    });
});
