import type { PiDigits } from "../pi/digits";
import type { InputStyle, RunRecord } from "../run/types";

export interface Prompt {
    shownFrom: number;
    shownTo: number;
    answerFrom: number;
    answerTo: number;
}

export interface SequenceConfig {
    prompts: Prompt[];
    lives: number | null;
    inputStyle: InputStyle;
    /** Input lockout after each finished prompt, passed or failed, classic input only (800 in the UI). */
    lockoutMs: number;
}

export type SequenceAction =
    | { type: "digit"; digit: number; t: number }
    | { type: "backspace"; t: number }
    | { type: "submit"; t: number };

export type PromptResult = "pass" | "fail";

export interface SequenceState {
    config: SequenceConfig;
    index: number;
    typed: number[];
    buffer: number[];
    results: PromptResult[];
    livesLeft: number | null;
    lockedUntil: number;
    correctDigits: number;
    startedAt: number | null;
    endedAt: number | null;
    mistakes: number[];
}

export interface SequenceResult {
    passed: number;
    total: number;
    passRate: number;
    challengePassed: boolean;
}

export type SequenceSetupError = "outOfBounds" | "badLength" | "badCount" | "rangeTooSmall";

export interface SequenceSetup {
    from: number;
    to: number;
    shownLen: number;
    answerLen: number;
    count: number;
}

const CHALLENGE_PASS_RATE = 0.8;
/** How many of a challenge's prompts must pass for it to count. */
export function passesNeeded(total: number): number {
    return Math.ceil(total * CHALLENGE_PASS_RATE);
}

const MIN_SETUP_VALUE = 1;
const MAX_SETUP_VALUE = 50;

function inSetupBounds(n: number): boolean {
    return Number.isInteger(n) && n >= MIN_SETUP_VALUE && n <= MAX_SETUP_VALUE;
}

/** Null when `makePrompts` can build the setup; the checks run in the order of the union. */
export function sequenceSetupError(setup: SequenceSetup, piLength: number): SequenceSetupError | null {
    const { from, to, shownLen, answerLen, count } = setup;

    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > piLength || from > to) {
        return "outOfBounds";
    }

    if (!inSetupBounds(shownLen) || !inSetupBounds(answerLen)) {
        return "badLength";
    }

    if (!inSetupBounds(count)) {
        return "badCount";
    }

    return to - from + 1 < shownLen + answerLen ? "rangeTooSmall" : null;
}

export function makePrompts(
    range: { from: number; to: number },
    shownLen: number,
    answerLen: number,
    count: number,
    rng: () => number,
    distinct = false,
): Prompt[] {
    const maxStart = range.to - shownLen - answerLen + 1;

    if (maxStart < range.from) {
        throw new RangeError(`range ${range.from}..${range.to} is too small for ${shownLen}+${answerLen}`);
    }

    const available = maxStart - range.from + 1;
    const swapped = new Map<number, number>();

    return Array.from({ length: distinct ? Math.min(count, available) : count }, (_, i) => {
        let offset = Math.floor(rng() * (available - (distinct ? i : 0)));

        if (distinct) {
            // Sample without replacement by swapping each pick with the last unused offset.
            const last = available - i - 1;
            const picked = swapped.get(offset) ?? offset;
            swapped.set(offset, swapped.get(last) ?? last);
            offset = picked;
        }

        const shownFrom = range.from + offset;
        const shownTo = shownFrom + shownLen - 1;

        return { shownFrom, shownTo, answerFrom: shownTo + 1, answerTo: shownTo + answerLen };
    });
}

export function createSequence(config: SequenceConfig): SequenceState {
    return {
        config,
        index: 0,
        typed: [],
        buffer: [],
        results: [],
        livesLeft: config.lives,
        lockedUntil: 0,
        correctDigits: 0,
        startedAt: null,
        endedAt: null,
        mistakes: [],
    };
}

function answerLength(p: Prompt): number {
    return p.answerTo - p.answerFrom + 1;
}

function finishPrompt(s: SequenceState, result: PromptResult, t: number): SequenceState {
    const failed = result === "fail" && s.livesLeft !== null;
    const livesLeft = failed && s.livesLeft !== null ? s.livesLeft - 1 : s.livesLeft;
    const index = s.index + 1;
    const done = index >= s.config.prompts.length || livesLeft === 0;
    // A pause after every finished prompt, so digits meant for one prompt never spill into the next.
    const lockout = s.config.inputStyle === "classic" ? s.config.lockoutMs : 0;

    return {
        ...s,
        lockedUntil: lockout > 0 ? t + lockout : s.lockedUntil,
        index,
        typed: [],
        buffer: [],
        results: [...s.results, result],
        livesLeft,
        endedAt: done ? t : null,
    };
}

function checkDigit(pi: PiDigits, s: SequenceState, prompt: Prompt, digit: number, t: number): SequenceState {
    const pos = prompt.answerFrom + s.typed.length;

    if (pi.at(pos) !== digit) {
        return finishPrompt({ ...s, mistakes: [...s.mistakes, pos] }, "fail", t);
    }

    const next = { ...s, typed: [...s.typed, digit], correctDigits: s.correctDigits + 1 };

    return next.typed.length === answerLength(prompt) ? finishPrompt(next, "pass", t) : next;
}

export function stepSequence(pi: PiDigits, s: SequenceState, a: SequenceAction): SequenceState {
    const prompt = s.config.prompts[s.index];

    if (s.endedAt !== null || prompt === undefined || a.t < s.lockedUntil) {
        return s;
    }

    const started = { ...s, startedAt: s.startedAt ?? a.t };
    const runway = s.config.inputStyle === "runway";

    switch (a.type) {
        case "digit":
            if (!runway) {
                return checkDigit(pi, started, prompt, a.digit, a.t);
            }

            if (s.buffer.length >= answerLength(prompt)) {
                return s;
            }

            return { ...started, buffer: [...s.buffer, a.digit] };

        case "backspace":
            return runway && s.buffer.length > 0 ? { ...started, buffer: s.buffer.slice(0, -1) } : s;

        case "submit": {
            if (!runway || s.buffer.length < answerLength(prompt)) {
                return s;
            }

            let next: SequenceState = { ...started, buffer: [] };

            for (const digit of s.buffer) {
                next = checkDigit(pi, next, prompt, digit, a.t);

                if (next.index !== s.index) {
                    break;
                }
            }

            return next;
        }
    }
}

export function sequenceResult(s: SequenceState): SequenceResult {
    const passed = s.results.filter((r) => r === "pass").length;
    const total = s.config.prompts.length;
    const passRate = total > 0 ? passed / total : 0;

    return { passed, total, passRate, challengePassed: total > 0 && passed >= passesNeeded(total) };
}

export function sequenceToRunRecord(
    s: SequenceState,
    meta: { mode: "sequence" | "challenge"; localDay: string },
): RunRecord {
    const prompts = s.config.prompts;
    const startedAt = s.startedAt ?? 0;

    return {
        mode: meta.mode,
        inputStyle: s.config.inputStyle,
        startDigit: prompts[0]?.answerFrom ?? 1,
        endPos: prompts.at(-1)?.answerTo ?? 0,
        digits: s.correctDigits,
        livesLeft: s.livesLeft,
        durationMs: s.startedAt === null ? 0 : (s.endedAt ?? startedAt) - startedAt,
        splits: [],
        mistakes: [...s.mistakes],
        chunkTarget: null,
        threshold: null,
        challengePassed: meta.mode === "challenge" ? sequenceResult(s).challengePassed : null,
        localDay: meta.localDay,
        createdAt: startedAt,
    };
}
