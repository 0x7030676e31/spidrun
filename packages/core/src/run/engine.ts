import type { PiDigits } from "../pi/digits";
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
    return { ...state, startedAt: state.startedAt ?? t, lastInputAt: t };
}

function lastDigit(pi: PiDigits, state: RunState): number {
    return Math.min(state.config.endDigit ?? pi.length, pi.length);
}

function onDigit(pi: PiDigits, state: RunState, digit: number, t: number): RunState {
    if (t < state.lockedUntil) {
        return state;
    }

    const s = touch(state, t);

    if (s.config.inputStyle === "runway") {
        throw new Error("TODO(Task 3): runway input");
    }

    if (s.config.lives === null) {
        throw new Error("TODO(Task 3): input without lives");
    }

    if (pi.at(s.cursor) === digit) {
        return commitCorrect(pi, s, digit, t);
    }

    return loseLife(s, digit, t, s.config.lockoutMs);
}

function onBackspace(state: RunState, t: number): RunState {
    if (state.config.lives !== null && state.config.inputStyle === "classic") {
        return state.startedAt === null ? state : touch(state, t);
    }

    throw new Error("TODO(Task 3): backspace");
}

function onSubmit(_pi: PiDigits, _state: RunState, _t: number): RunState {
    throw new Error("TODO(Task 3): submit");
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
        lockedUntil: t + lockoutMs,
        wrongCount: s.wrongCount + 1,
        mistakes: [...s.mistakes, pos],
        events: [...s.events, { type: "wrong", pos, typed, t }, { type: "lifeLost", livesLeft, t }],
    };

    return livesLeft <= 0 ? end(next, "outOfLives", t, t) : next;
}
