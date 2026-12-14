import { describe, expect, test } from "vitest";

import { dailyChallengePrompts } from "../src/sequence/daily";
import {
    createSequence,
    makePrompts,
    type Prompt,
    passesNeeded,
    type SequenceAction,
    type SequenceConfig,
    type SequenceState,
    sequenceResult,
    sequenceSetupError,
    sequenceToRunRecord,
    stepSequence,
} from "../src/sequence/session";
import { fnv1a, mulberry32 } from "../src/util/rng";
import { pi } from "./helpers";

// pi digits: 1 4 1 5 9 2 6 5 3 5 8 9 7 9 3 2 3 8 4 6 ...

function apply(state: SequenceState, actions: SequenceAction[]): SequenceState {
    return actions.reduce((s, a) => stepSequence(pi, s, a), state);
}

function typeAnswer(state: SequenceState, digits: string, t = 1): SequenceState {
    return apply(
        state,
        [...digits].map((ch) => ({ type: "digit", digit: Number(ch), t })),
    );
}

// prompt A: shown 1..2 ("14"), answer 3..4 ("15"); prompt B: shown 5..6 ("92"), answer 7..8 ("65")
const PROMPTS: Prompt[] = [
    { shownFrom: 1, shownTo: 2, answerFrom: 3, answerTo: 4 },
    { shownFrom: 5, shownTo: 6, answerFrom: 7, answerTo: 8 },
];

function config(overrides: Partial<SequenceConfig> = {}): SequenceConfig {
    return { prompts: PROMPTS, lives: 3, inputStyle: "classic", lockoutMs: 0, ...overrides };
}

describe("rng", () => {
    test("mulberry32 is deterministic and in [0, 1)", () => {
        const a = mulberry32(fnv1a("seed"));
        const b = mulberry32(fnv1a("seed"));
        const values = Array.from({ length: 100 }, () => a());

        expect(values).toEqual(Array.from({ length: 100 }, () => b()));
        expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
    });
});

describe("makePrompts", () => {
    test("stays inside the range and is contiguous", () => {
        for (const p of makePrompts({ from: 1, to: 100 }, 10, 10, 50, mulberry32(1))) {
            expect(p.shownFrom).toBeGreaterThanOrEqual(1);
            expect(p.answerTo).toBeLessThanOrEqual(100);
            expect(p.answerFrom).toBe(p.shownTo + 1);
            expect(p.shownTo - p.shownFrom + 1).toBe(10);
            expect(p.answerTo - p.answerFrom + 1).toBe(10);
        }
    });

    test("a range exactly one prompt long yields that prompt", () => {
        expect(makePrompts({ from: 1, to: 20 }, 10, 10, 2, mulberry32(7))).toEqual([
            { shownFrom: 1, shownTo: 10, answerFrom: 11, answerTo: 20 },
            { shownFrom: 1, shownTo: 10, answerFrom: 11, answerTo: 20 },
        ]);
    });

    test("a range too small for one prompt throws", () => {
        expect(() => makePrompts({ from: 1, to: 19 }, 10, 10, 1, mulberry32(7))).toThrow(RangeError);
    });
});

describe("sequence session", () => {
    test("completing all answer digits correctly passes the prompt", () => {
        const s = typeAnswer(createSequence(config()), "15");

        expect(s.results).toEqual(["pass"]);
        expect(s.index).toBe(1);
        expect(s.typed).toEqual([]);
        expect(s.startedAt).toBe(1);
    });

    test("classic: a wrong digit fails the prompt, costs a life and moves on", () => {
        const s = typeAnswer(createSequence(config()), "0");

        expect(s.results).toEqual(["fail"]);
        expect(s.livesLeft).toBe(2);
        expect(s.index).toBe(1);
        expect(s.mistakes).toEqual([3]);
    });

    test("without lives a wrong digit fails the prompt but costs nothing", () => {
        const s = typeAnswer(createSequence(config({ lives: null })), "0");

        expect(s.results).toEqual(["fail"]);
        expect(s.livesLeft).toBeNull();
    });

    test("runway: submit checks the whole buffer; any wrong digit fails the prompt", () => {
        let s = createSequence(config({ inputStyle: "runway" }));
        s = typeAnswer(s, "19");
        s = apply(s, [{ type: "backspace", t: 1 }]);
        s = typeAnswer(s, "5");

        expect(s.buffer).toEqual([1, 5]);

        s = apply(s, [{ type: "submit", t: 2 }]);

        expect(s.results).toEqual(["pass"]);

        s = typeAnswer(s, "60");
        s = apply(s, [{ type: "submit", t: 3 }]);

        expect(s.results).toEqual(["pass", "fail"]);
        expect(s.endedAt).toBe(3);
    });

    test("runway: an incomplete buffer cannot be submitted, and the buffer is capped at the answer length", () => {
        let s = typeAnswer(createSequence(config({ inputStyle: "runway" })), "1");
        const before = s;

        s = apply(s, [{ type: "submit", t: 2 }]);
        expect(s).toBe(before);

        s = typeAnswer(s, "55");
        expect(s.buffer).toEqual([1, 5]);
    });

    test("classic with lives: a double-tap on a wrong key during the lockout costs only one life", () => {
        let s = createSequence(config({ lockoutMs: 800 }));
        s = apply(s, [
            { type: "digit", digit: 0, t: 1000 },
            { type: "digit", digit: 0, t: 1030 },
        ]);

        expect(s.livesLeft).toBe(2);
        expect(s.results).toEqual(["fail"]);

        s = apply(s, [{ type: "digit", digit: 6, t: 1800 }]);

        expect(s.typed).toEqual([6]);
    });

    test("a failed challenge prompt locks classic input for 800 ms", () => {
        let s = createSequence(config({ lives: null, lockoutMs: 800 }));
        s = apply(s, [
            { type: "digit", digit: 0, t: 1000 },
            { type: "digit", digit: 6, t: 1799 },
        ]);

        expect(s.results).toEqual(["fail"]);
        expect(s.typed).toEqual([]);

        s = apply(s, [{ type: "digit", digit: 6, t: 1800 }]);

        expect(s.typed).toEqual([6]);
    });

    test("a completed prompt also locks classic input for 800 ms", () => {
        let s = createSequence(config({ lockoutMs: 800 }));
        s = apply(s, [
            { type: "digit", digit: 1, t: 1000 },
            { type: "digit", digit: 5, t: 1000 },
            { type: "digit", digit: 6, t: 1799 },
        ]);

        expect(s.results).toEqual(["pass"]);
        expect(s.typed).toEqual([]);

        s = apply(s, [{ type: "digit", digit: 6, t: 1800 }]);

        expect(s.typed).toEqual([6]);
    });

    test("runway input never locks in the challenge", () => {
        let s = createSequence(config({ lives: null, inputStyle: "runway", lockoutMs: 800 }));
        s = apply(s, [
            { type: "digit", digit: 0, t: 1000 },
            { type: "digit", digit: 0, t: 1000 },
            { type: "submit", t: 1001 },
        ]);
        s = apply(s, [{ type: "digit", digit: 6, t: 1002 }]);

        expect(s.results).toEqual(["fail"]);
        expect(s.buffer).toEqual([6]);
    });

    test("the run ends when all prompts are done", () => {
        const s = typeAnswer(createSequence(config()), "1565");

        expect(s.results).toEqual(["pass", "pass"]);
        expect(s.endedAt).toBe(1);
    });

    test("the run ends when lives reach 0", () => {
        const many = Array.from({ length: 5 }, () => PROMPTS[0] as Prompt);
        const s = typeAnswer(createSequence(config({ prompts: many })), "000");

        expect(s.livesLeft).toBe(0);
        expect(s.results).toEqual(["fail", "fail", "fail"]);
        expect(s.endedAt).toBe(1);
    });

    test("challenge: 16/20 passes, 15/20 fails", () => {
        const twenty = Array.from({ length: 20 }, () => PROMPTS[0] as Prompt);
        const base = createSequence(config({ prompts: twenty, lives: null }));
        const results = (pass: number) => [
            ...Array.from({ length: pass }, () => "pass" as const),
            ...Array.from({ length: 20 - pass }, () => "fail" as const),
        ];

        expect(sequenceResult({ ...base, results: results(16) })).toEqual({
            passed: 16,
            total: 20,
            passRate: 0.8,
            challengePassed: true,
        });
        expect(sequenceResult({ ...base, results: results(15) }).challengePassed).toBe(false);
    });

    test("sequenceToRunRecord sets challengePassed for the challenge and null for a plain sequence", () => {
        const s = typeAnswer(createSequence(config({ lives: null })), "1560");
        const challenge = sequenceToRunRecord(s, { mode: "challenge", localDay: "2026-12-11" });
        const plain = sequenceToRunRecord(s, { mode: "sequence", localDay: "2026-12-11" });

        expect(challenge).toMatchObject({
            mode: "challenge",
            startDigit: 3,
            endPos: 8,
            digits: 3,
            mistakes: [8],
            challengePassed: false,
            threshold: null,
            livesLeft: null,
        });
        expect(plain.challengePassed).toBeNull();
    });
});

describe("daily challenge", () => {
    test("needs four prompts in five, rounded up", () => {
        expect(passesNeeded(20)).toBe(16);
        expect(passesNeeded(11)).toBe(9);
    });

    test("deterministic per day+uid and differs across days", () => {
        expect(dailyChallengePrompts("2026-12-11", "u1", 3200)).toEqual(
            dailyChallengePrompts("2026-12-11", "u1", 3200),
        );
        expect(dailyChallengePrompts("2026-12-12", "u1", 3200)).not.toEqual(
            dailyChallengePrompts("2026-12-11", "u1", 3200),
        );
    });

    test("gives a fresh player several distinct, short prompts", () => {
        const prompts = dailyChallengePrompts("2026-12-11", "u1", 0);

        expect(prompts).toHaveLength(11);
        expect(new Set(prompts.map((p) => p.shownFrom)).size).toBe(prompts.length);
        expect(prompts.every((p) => p.answerTo <= 20 && p.answerTo - p.answerFrom === 4)).toBe(true);
    });

    test("window: 1..floor(best/2) for a large best; 20 prompts of 10/10; small bests stay within 100", () => {
        const big = dailyChallengePrompts("2026-12-11", "u1", 3200);

        expect(big).toHaveLength(20);
        expect(Math.max(...big.map((p) => p.answerTo))).toBeLessThanOrEqual(1600);
        expect(big.every((p) => p.shownTo - p.shownFrom === 9 && p.answerTo - p.answerFrom === 9)).toBe(true);

        for (const best of [0, 39]) {
            const small = dailyChallengePrompts("2026-12-11", "u1", best);

            expect(Math.max(...small.map((p) => p.answerTo))).toBeLessThanOrEqual(100);
        }
    });

    test("the window never jumps down as best grows, and stays within what was recited", () => {
        const windowEnd = (best: number) =>
            Math.max(...dailyChallengePrompts("2026-12-11", "u1", best).map((p) => p.answerTo));

        expect(windowEnd(39)).toBeLessThanOrEqual(39);
        expect(windowEnd(150)).toBeLessThanOrEqual(100);

        for (const best of [40, 60, 100]) {
            const prompts = dailyChallengePrompts("2026-12-11", "u1", best);

            expect(new Set(prompts.map((p) => p.shownFrom)).size).toBeGreaterThan(1);
            expect(windowEnd(best)).toBeLessThanOrEqual(best);
        }
    });
});

describe("sequenceSetupError", () => {
    const valid = { from: 1, to: 100, shownLen: 5, answerLen: 5, count: 10 };
    const check = (o: Partial<typeof valid>) => sequenceSetupError({ ...valid, ...o }, 1000);

    test("accepts a valid setup", () => {
        expect(check({})).toBeNull();
        expect(check({ from: 1, to: 1000, shownLen: 50, answerLen: 50, count: 50 })).toBeNull();
        expect(check({ to: 10 })).toBeNull();
    });

    test("rejects a range outside the digits or reversed", () => {
        expect(check({ from: 0 })).toBe("outOfBounds");
        expect(check({ to: 1001 })).toBe("outOfBounds");
        expect(check({ from: 50, to: 49 })).toBe("outOfBounds");
        expect(check({ from: 1.5 })).toBe("outOfBounds");
    });

    test("rejects lengths outside 1..50 or non-integer", () => {
        expect(check({ shownLen: 0 })).toBe("badLength");
        expect(check({ answerLen: 51 })).toBe("badLength");
        expect(check({ shownLen: 2.5 })).toBe("badLength");
    });

    test("rejects a prompt count outside 1..50", () => {
        expect(check({ count: 0 })).toBe("badCount");
        expect(check({ count: 51 })).toBe("badCount");
        expect(check({ count: 1.5 })).toBe("badCount");
    });

    test("rejects a range smaller than shown plus answer", () => {
        expect(check({ to: 9 })).toBe("rangeTooSmall");
    });
});
