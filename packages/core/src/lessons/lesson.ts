import { type DigitRange, groupsOf } from "../chunks/chunks";
import { type ChunkLayout, sectionsOf } from "../chunks/layout";
import type { PiDigits } from "../pi/digits";
import type { InputStyle, RunRecord } from "../run/types";

/** 0 normal, 1 faster, 2 fastest. */
export type LessonSpeed = 0 | 1 | 2;

/** Input pause after which the rest of the current piece is shown again. */
export const LESSON_STALL_MS = 8000;

export interface LessonStep extends DigitRange {
    /** False for the unaided steps: the pattern only plays after a stall or a wrong digit. */
    preview: boolean;
    /** Clean attempts needed to move on. */
    repeats: number;
    speed: LessonSpeed;
}

export interface LessonReplay extends DigitRange {
    speed: LessonSpeed;
}

/** What the whole lesson typed, for its record. Times are the clock's ms. */
export interface LessonTally {
    correct: number;
    /** Positions of wrong digits, in the order they were typed. */
    mistakes: number[];
    firstInputAt: number | null;
    lastInputAt: number | null;
}

export interface LessonState {
    steps: LessonStep[];
    tally: LessonTally;
    index: number;
    phase: "watch" | "type" | "done";
    /** Digits of the current attempt typed so far. */
    typed: number;
    cleanCount: number;
    /** False once the current attempt needed a stall replay. */
    attemptClean: boolean;
    lastInputAt: number | null;
    /** What to play now; null when nothing plays. */
    replay: LessonReplay | null;
    last: "correct" | "wrong" | "attemptDone" | "stepDone" | "lessonDone" | null;
}

export type LessonAction =
    | { type: "previewDone"; t: number }
    | { type: "digit"; digit: number; t: number }
    | { type: "tick"; t: number };

const NEW_PIECE_REPEATS = 2;
const TOGETHER_REPEATS = 1;
const UNAIDED_REPEATS = 2;
const FASTEST: LessonSpeed = 2;

export function sectionLessonPieces(n: number, layout: ChunkLayout, section: number): DigitRange[] {
    const range = sectionsOf(n, layout)[section];

    if (range === undefined) {
        return [];
    }

    return groupsOf(n, layout.breaks).filter((g) => g.from >= range.from && g.to <= range.to);
}

export function chunkLessonPieces(n: number, layout: ChunkLayout): DigitRange[] {
    return sectionsOf(n, layout);
}

/**
 * Each new piece twice, then everything so far once, then the whole range twice with no preview.
 * A step that repeats the range of the step before it is merged into it.
 */
export function lessonSteps(pieces: DigitRange[]): LessonStep[] {
    const first = pieces[0];
    const last = pieces[pieces.length - 1];

    if (first === undefined || last === undefined) {
        return [];
    }

    const ladder: Omit<LessonStep, "speed">[] = [];
    const add = (from: number, to: number, repeats: number): void => {
        const previous = ladder[ladder.length - 1];

        if (previous !== undefined && previous.from === from && previous.to === to) {
            previous.repeats = Math.max(previous.repeats, repeats);
        } else {
            ladder.push({ from, to, preview: true, repeats });
        }
    };

    pieces.forEach((piece, i) => {
        add(piece.from, piece.to, NEW_PIECE_REPEATS);

        if (i > 0) {
            add(first.from, piece.to, TOGETHER_REPEATS);
        }
    });

    add(first.from, last.to, TOGETHER_REPEATS);

    // A preview's speed is how many times each of its digits was already previewed, at least.
    const seen = new Map<number, number>();
    const steps: LessonStep[] = ladder.map((step) => {
        let least = Number.POSITIVE_INFINITY;

        for (let pos = step.from; pos <= step.to; pos++) {
            least = Math.min(least, seen.get(pos) ?? 0);
            seen.set(pos, (seen.get(pos) ?? 0) + 1);
        }

        return { ...step, speed: Math.min(FASTEST, least) as LessonSpeed };
    });

    steps.push({ from: first.from, to: last.to, preview: false, repeats: UNAIDED_REPEATS, speed: FASTEST });

    return steps;
}

function enterStep(steps: LessonStep[], index: number, tally: LessonTally): LessonState {
    const step = steps[index];

    if (step === undefined) {
        return {
            steps,
            tally,
            index,
            phase: "done",
            typed: 0,
            cleanCount: 0,
            attemptClean: true,
            lastInputAt: null,
            replay: null,
            last: "lessonDone",
        };
    }

    return {
        steps,
        tally,
        index,
        phase: step.preview ? "watch" : "type",
        typed: 0,
        cleanCount: 0,
        attemptClean: true,
        lastInputAt: null,
        replay: step.preview ? { from: step.from, to: step.to, speed: step.speed } : null,
        last: index === 0 ? null : "stepDone",
    };
}

export function createLesson(steps: LessonStep[]): LessonState {
    return enterStep(steps, 0, { correct: 0, mistakes: [], firstInputAt: null, lastInputAt: null });
}

function replaySpeed(step: LessonStep): LessonSpeed {
    return step.preview ? step.speed : FASTEST;
}

/** Returns the same state when the action changes nothing. */
export function lessonAction(pi: PiDigits, s: LessonState, action: LessonAction): LessonState {
    const step = s.steps[s.index];

    if (step === undefined || s.phase === "done") {
        return s;
    }

    switch (action.type) {
        case "previewDone":
            return s.phase === "watch"
                ? { ...s, phase: "type", replay: null, lastInputAt: action.t, last: null }
                : s;

        case "tick": {
            if (s.phase !== "type" || s.lastInputAt === null || action.t - s.lastInputAt < LESSON_STALL_MS) {
                return s;
            }

            return {
                ...s,
                phase: "watch",
                attemptClean: false,
                replay: { from: step.from + s.typed, to: step.to, speed: replaySpeed(step) },
                last: null,
            };
        }

        case "digit": {
            // Typing during a preview skips the rest of it, and the digit counts.
            if (s.phase === "watch") {
                return lessonAction(pi, lessonAction(pi, s, { type: "previewDone", t: action.t }), action);
            }

            const pos = step.from + s.typed;
            const right = pi.at(pos) === action.digit;
            const tally: LessonTally = {
                correct: s.tally.correct + (right ? 1 : 0),
                mistakes: right ? s.tally.mistakes : [...s.tally.mistakes, pos],
                firstInputAt: s.tally.firstInputAt ?? action.t,
                lastInputAt: action.t,
            };

            if (!right) {
                return {
                    ...s,
                    tally,
                    phase: "watch",
                    typed: 0,
                    cleanCount: 0,
                    attemptClean: true,
                    replay: { from: step.from, to: step.to, speed: replaySpeed(step) },
                    last: "wrong",
                };
            }

            const typed = s.typed + 1;

            if (step.from + typed <= step.to) {
                return { ...s, tally, typed, lastInputAt: action.t, last: "correct" };
            }

            const cleanCount = s.cleanCount + (s.attemptClean ? 1 : 0);

            if (cleanCount >= step.repeats) {
                const next = enterStep(s.steps, s.index + 1, tally);

                // A step with no preview takes input at once, so its stall clock starts now.
                return next.phase === "type" ? { ...next, lastInputAt: action.t } : next;
            }

            return {
                ...s,
                tally,
                typed: 0,
                cleanCount,
                attemptClean: true,
                lastInputAt: action.t,
                last: "attemptDone",
            };
        }
    }
}

/** The log record of a finished lesson: its range, every correct digit typed and every wrong position. */
export function lessonRecord(
    s: LessonState,
    meta: { chunk: number; localDay: string; inputStyle: InputStyle },
): RunRecord {
    const first = s.steps[0];
    const last = s.steps.at(-1);
    const startedAt = s.tally.firstInputAt ?? 0;

    return {
        mode: "lesson",
        inputStyle: meta.inputStyle,
        startDigit: first?.from ?? 1,
        endPos: last?.to ?? 0,
        digits: s.tally.correct,
        livesLeft: null,
        durationMs: (s.tally.lastInputAt ?? startedAt) - startedAt,
        splits: [],
        mistakes: [...s.tally.mistakes],
        chunkTarget: meta.chunk,
        threshold: null,
        challengePassed: null,
        localDay: meta.localDay,
        createdAt: startedAt,
    };
}
