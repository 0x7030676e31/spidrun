export type InputStyle = "classic" | "runway";
export type RunMode =
    | "ranked"
    | "sequence"
    | "challenge"
    | "practice"
    | "learn"
    | "review"
    | "legendary"
    /** A finished chunk lesson: counts toward XP, mastery points and quests only. */
    | "lesson"
    /** Ranked without lives: one mistake ends it, and so does an empty meter. */
    | "noMercy";
export type MilestoneTier = 20 | 100 | 500 | 1000;
export type EndReason = "outOfLives" | "reachedEnd" | "quit" | "idle" | "timeLimit" | "drained";

export interface RunConfig {
    mode: RunMode;
    inputStyle: InputStyle;
    startDigit: number;
    /** Last digit of the run; null means the end of the available pi digits. */
    endDigit: number | null;
    /** null means no lives: errors are flagged and backspace is allowed. */
    lives: number | null;
    /** Input lockout after a wrong digit, classic input with lives only. */
    lockoutMs: number;
    idleTimeoutMs: number | null;
    maxDurationMs: number | null;
    chunkTarget: number | null;
    /** Drains between correct digits; the run ends when it empties. */
    meter?: boolean;
}

export interface Entry {
    pos: number;
    digit: number;
    correct: boolean;
    t: number;
}

export type RunAction =
    | { type: "digit"; digit: number; t: number }
    | { type: "backspace"; t: number }
    | { type: "submit"; t: number }
    | { type: "quit"; t: number }
    | { type: "tick"; t: number };

export type RunEvent =
    | { type: "correct"; pos: number; t: number }
    | { type: "wrong"; pos: number; typed: number; t: number }
    | { type: "lifeLost"; livesLeft: number; t: number }
    | { type: "milestone"; count: number; tier: MilestoneTier; t: number }
    | { type: "split"; index: number; elapsedMs: number; t: number }
    | { type: "ended"; reason: EndReason; t: number };

/** The No mercy meter as last set: at the first input or a correct digit. */
export interface MeterPoint {
    /** 0 to 1. */
    value: number;
    /** When `value` was set. */
    at: number;
    /** Correct digits up to `at`; sets the drain from there on. */
    correct: number;
}

export interface RunState {
    config: RunConfig;
    /** Next position to type. */
    cursor: number;
    entries: Entry[];
    buffer: number[];
    livesLeft: number | null;
    lockedUntil: number;
    correctCount: number;
    wrongCount: number;
    mistakes: number[];
    lastMilestone: number;
    splits: number[];
    startedAt: number | null;
    lastInputAt: number | null;
    endedAt: number | null;
    events: RunEvent[];
    /** Kept up to date on every run so the meter reads in constant time; null before the first input. */
    meter: MeterPoint | null;
}

/** A finished run as stored in the log. Digits per second and accuracy are derived, not stored. */
export interface RunRecord {
    mode: RunMode;
    inputStyle: InputStyle;
    startDigit: number;
    /** Last committed position; startDigit − 1 when nothing was committed. */
    endPos: number;
    digits: number;
    livesLeft: number | null;
    durationMs: number;
    /** Elapsed ms at each split, rounded to 10 ms. */
    splits: number[];
    /** Positions of every wrong attempt. */
    mistakes: number[];
    chunkTarget: number | null;
    /** Ranked only: the done threshold in force when the run was played. */
    threshold: number | null;
    /** Challenge only. */
    challengePassed: boolean | null;
    localDay: string;
    createdAt: number;
}
