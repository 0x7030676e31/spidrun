export type InputStyle = "classic" | "runway";

export type RunMode = "ranked" | "sequence" | "challenge" | "practice" | "learn" | "review";

export type MilestoneTier = 20 | 100 | 500 | 1000;

export type EndReason = "outOfLives" | "reachedEnd" | "quit" | "idle" | "timeLimit";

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
}
