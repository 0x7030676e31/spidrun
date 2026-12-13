import type { PiDigits } from "../pi/digits";
import { advanceMeter, foldMeter, meterEmptiesAt, startMeter } from "./meter";
import { milestoneTier } from "./milestones";
import type { EndReason, RunAction, RunConfig, RunEvent, RunState } from "./types";

const SPLIT_EVERY = 100;

export function createRun(config: RunConfig): RunState {
    return {
        config,
        cursor: config.startDigit,
        entries: [],
        buffer: [],
        livesLeft: config.lives,
        lockedUntil: 0,
        correctCount: 0,
        wrongCount: 0,
        mistakes: [],
        lastMilestone: 0,
        splits: [],
        startedAt: null,
        lastInputAt: null,
        endedAt: null,
        events: [],
        meter: null,
    };
}

/** Pure reducer: returns a new state, or the same object when the action changes nothing. */
export function step(pi: PiDigits, state: RunState, action: RunAction): RunState {
    if (state.endedAt !== null) {
        return state;
    }

    const timedOut = checkTimeouts(state, action.t);

    if (timedOut !== state || action.type === "tick") {
        return timedOut;
    }

    switch (action.type) {
        case "quit":
            return end(state, "quit", action.t, action.t);
        case "digit":
            return onDigit(pi, state, action.digit, action.t);
        case "backspace":
            return onBackspace(state, action.t);
        case "submit":
            return onSubmit(pi, state, action.t);
    }
}

function checkTimeouts(state: RunState, t: number): RunState {
    const { idleTimeoutMs, maxDurationMs } = state.config;

    if (state.startedAt === null) {
        return state;
    }

    const empty = state.config.meter === true ? meterEmptiesAt(state) : null;

    if (empty !== null && t >= empty) {
        return end(state, "drained", empty, t);
    }

    if (idleTimeoutMs !== null && state.lastInputAt !== null && t - state.lastInputAt >= idleTimeoutMs) {
        return end(state, "idle", state.lastInputAt, t);
    }

    if (maxDurationMs !== null && t - state.startedAt >= maxDurationMs) {
        return end(state, "timeLimit", state.startedAt + maxDurationMs, t);
    }

    return state;
}

function end(state: RunState, reason: EndReason, endedAt: number, t: number): RunState {
    return {
        ...state,
        buffer: [],
        endedAt,
        events: [...state.events, { type: "ended", reason, t }],
    };
}

function touch(state: RunState, t: number): RunState {
    return { ...state, startedAt: state.startedAt ?? t, lastInputAt: t, meter: state.meter ?? startMeter(t) };
}

function lastDigit(pi: PiDigits, state: RunState): number {
    return Math.min(state.config.endDigit ?? pi.length, pi.length);
}

function onDigit(pi: PiDigits, state: RunState, digit: number, t: number): RunState {
    if (t < state.lockedUntil) {
        return state;
    }

    if (state.config.inputStyle === "runway") {
        if (state.cursor + state.buffer.length > lastDigit(pi, state)) {
            return state;
        }

        return { ...touch(state, t), buffer: [...state.buffer, digit] };
    }

    return checkDigit(pi, touch(state, t), digit, t);
}

function checkDigit(pi: PiDigits, s: RunState, digit: number, t: number): RunState {
    if (pi.at(s.cursor) === digit) {
        return commitCorrect(pi, s, digit, t);
    }

    if (s.config.lives === null) {
        return commitWrong(pi, s, digit, t);
    }

    const lockoutMs = s.config.inputStyle === "classic" ? s.config.lockoutMs : 0;

    return loseLife(s, digit, t, lockoutMs);
}

function onBackspace(state: RunState, t: number): RunState {
    if (state.buffer.length > 0) {
        return { ...touch(state, t), buffer: state.buffer.slice(0, -1) };
    }

    const last = state.entries.at(-1);

    if (state.config.lives !== null || last === undefined) {
        return state.startedAt === null ? state : touch(state, t);
    }

    const entries = state.entries.slice(0, -1);

    return {
        ...touch(state, t),
        cursor: state.cursor - 1,
        entries,
        correctCount: state.correctCount - (last.correct ? 1 : 0),
        meter: last.correct ? foldMeter(state.startedAt ?? t, entries) : state.meter,
    };
}

function onSubmit(pi: PiDigits, state: RunState, t: number): RunState {
    if (state.buffer.length === 0) {
        return state;
    }

    const buffered = state.buffer;
    let s: RunState = { ...touch(state, t), buffer: [] };

    for (const digit of buffered) {
        const livesBefore = s.livesLeft;
        s = checkDigit(pi, s, digit, t);

        if (s.endedAt !== null || s.livesLeft !== livesBefore) {
            break;
        }
    }

    return s;
}

function commitWrong(pi: PiDigits, s: RunState, digit: number, t: number): RunState {
    const pos = s.cursor;

    const next: RunState = {
        ...s,
        cursor: pos + 1,
        entries: [...s.entries, { pos, digit, correct: false, t }],
        wrongCount: s.wrongCount + 1,
        mistakes: [...s.mistakes, pos],
        events: [...s.events, { type: "wrong", pos, typed: digit, t }],
    };

    return pos >= lastDigit(pi, s) ? end(next, "reachedEnd", t, t) : next;
}

function commitCorrect(pi: PiDigits, s: RunState, digit: number, t: number): RunState {
    const pos = s.cursor;
    const correctCount = s.correctCount + 1;
    const events: RunEvent[] = [...s.events, { type: "correct", pos, t }];
    let { lastMilestone, splits } = s;

    if (correctCount > lastMilestone) {
        const tier = milestoneTier(correctCount);
        lastMilestone = correctCount;

        if (tier !== null) {
            events.push({ type: "milestone", count: correctCount, tier, t });
        }
    }

    if (pos % SPLIT_EVERY === 0 && s.startedAt !== null) {
        const elapsedMs = t - s.startedAt;
        events.push({ type: "split", index: splits.length, elapsedMs, t });
        splits = [...splits, elapsedMs];
    }

    const next: RunState = {
        ...s,
        cursor: pos + 1,
        entries: [...s.entries, { pos, digit, correct: true, t }],
        correctCount,
        meter: advanceMeter(s.meter ?? startMeter(s.startedAt ?? t), t),
        lastMilestone,
        splits,
        events,
    };

    return pos >= lastDigit(pi, s) ? end(next, "reachedEnd", t, t) : next;
}

function loseLife(s: RunState, typed: number, t: number, lockoutMs: number): RunState {
    const pos = s.cursor;
    const livesLeft = (s.livesLeft ?? 0) - 1;

    const next: RunState = {
        ...s,
        livesLeft,
        lockedUntil: lockoutMs > 0 ? t + lockoutMs : s.lockedUntil,
        wrongCount: s.wrongCount + 1,
        mistakes: [...s.mistakes, pos],
        events: [...s.events, { type: "wrong", pos, typed, t }, { type: "lifeLost", livesLeft, t }],
    };

    return livesLeft <= 0 ? end(next, "outOfLives", t, t) : next;
}
