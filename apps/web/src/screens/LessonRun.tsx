import {
    createLesson,
    type DigitRange,
    type Entry,
    keypadGrid,
    type LessonSpeed,
    type LessonState,
    lessonAction,
    lessonSteps,
    type PiDigits,
    type Profile,
} from "@spidrun/core";
import { createMemo, createSignal, type JSX, onCleanup, Show } from "solid-js";

import DigitList from "../components/DigitList/DigitList";
import Icon from "../components/Icon/Icon";
import Keypad, { keypadLook, useKeyboardInput } from "../components/Keypad/Keypad";
import PatternOverlay from "../components/PatternOverlay/PatternOverlay";
import QuitConfirm from "../components/QuitConfirm/QuitConfirm";
import Restartable from "../components/Restartable/Restartable";
import type { Feedback } from "../lib/feedback";
import type { Clock } from "../state/runController";
import styles from "./LessonRun.module.scss";

const TICK_MS = 50;
/** How long each key stays the newest lit one, by speed. */
const KEY_MS: Record<LessonSpeed, number> = { 0: 520, 1: 340, 2: 200 };
/** How long the whole path stays up before input opens, by speed. */
const HOLD_MS: Record<LessonSpeed, number> = { 0: 700, 1: 500, 2: 350 };

export interface LessonSession {
    pi: PiDigits;
    profile: Profile;
    pieces: DigitRange[];
    breaks?: number[];
}

interface LessonRunProps {
    session: LessonSession;
    clock: Clock;
    feedback: Feedback;
    /** Called once, with the finished lesson. */
    onDone(finished: LessonState): void;
    onQuit(): void;
}

function reducedMotion(): boolean {
    return (
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
}

function Attempt(p: LessonRunProps & { onRestart(): void }): JSX.Element {
    const { pi, profile } = p.session;
    const [state, setState] = createSignal<LessonState>(createLesson(lessonSteps(p.session.pieces)));
    const [now, setNow] = createSignal(p.clock.now());
    const [previewStart, setPreviewStart] = createSignal(p.clock.now());

    const apply = (next: LessonState): void => {
        const before = state();

        if (next === before) {
            return;
        }

        if (next.last === "correct" || next.last === "attemptDone" || next.last === "stepDone") {
            p.feedback.key(true);
        } else if (next.last === "wrong") {
            p.feedback.key(false);
        }

        if (next.replay !== null && next.replay !== before.replay) {
            setPreviewStart(p.clock.now());
        }

        setState(next);

        if (next.phase === "done") {
            p.feedback.runEnded("best");
            p.onDone(next);
        }
    };

    const replay = () => state().replay;
    const previewLength = (): number => {
        const r = replay();

        return r === null ? 0 : r.to - r.from + 1;
    };
    const previewEnds = (): number => {
        const r = replay();

        if (r === null) {
            return 0;
        }

        return previewLength() * KEY_MS[r.speed] + HOLD_MS[r.speed];
    };

    const stop = p.clock.setInterval(() => {
        const t = p.clock.now();

        setNow(t);

        if (state().phase === "watch" && t - previewStart() >= previewEnds()) {
            apply(lessonAction(pi, state(), { type: "previewDone", t }));
        } else {
            apply(lessonAction(pi, state(), { type: "tick", t }));
        }
    }, TICK_MS);

    onCleanup(stop);

    const lit = (): number => {
        const r = replay();

        if (r === null) {
            return Number.POSITIVE_INFINITY;
        }

        if (reducedMotion()) {
            return previewLength();
        }

        return Math.min(previewLength(), Math.floor((now() - previewStart()) / KEY_MS[r.speed]) + 1);
    };

    // A key press that starts a replay bubbles up as the same pointerdown; it must not skip that replay.
    let keyPressed = false;

    const skipPreview = (): void => {
        if (state().phase === "watch" && !keyPressed) {
            apply(lessonAction(pi, state(), { type: "previewDone", t: p.clock.now() }));
        }
    };

    const digit = (d: number): void => {
        keyPressed = true;
        queueMicrotask(() => {
            keyPressed = false;
        });
        apply(lessonAction(pi, state(), { type: "digit", digit: d, t: p.clock.now() }));
    };

    const [asking, setAsking] = createSignal(false);

    useKeyboardInput({ digit, quit: () => setAsking(true) }, () => !asking());

    const step = () => state().steps[state().index];
    const typedFrom = (): number => step()?.from ?? 1;
    const entries = createMemo((): Entry[] =>
        Array.from({ length: state().typed }, (_, i) => ({
            pos: typedFrom() + i,
            digit: pi.at(typedFrom() + i),
            correct: true,
            t: 0,
        })),
    );
    // A replay while it plays; a step with a preview stays drawn while you type it, fading as you go.
    const shown = (): DigitRange | null => {
        const current = step();

        return replay() ?? (current?.preview === true ? { from: current.from, to: current.to } : null);
    };
    const shownTyped = (): number => {
        const range = shown();

        return range === null ? 0 : Math.max(0, typedFrom() + state().typed - range.from);
    };

    return (
        <div class={styles.lesson} onPointerDown={skipPreview} data-lesson-run>
            <div class={styles.top}>
                <div class={styles.title}>
                    <span>
                        Digits {step()?.from}–{step()?.to}
                    </span>
                    <span class={styles.step}>
                        Step {state().index + 1} of {state().steps.length}
                        <span class={styles.hint} aria-live="polite">
                            {state().phase === "watch"
                                ? "Watch the pattern"
                                : step()?.preview
                                  ? "Your turn"
                                  : "From memory"}
                        </span>
                    </span>
                    <Show when={step()}>
                        {(current) => (
                            <span class={styles.step} aria-live="polite">
                                {state().cleanCount} of {current().repeats} clean passes
                            </span>
                        )}
                    </Show>
                    <span class={styles.previewText} aria-live="polite">
                        <Show when={replay()}>
                            {(range) => `Preview: ${pi.slice(range().from, range().to).split("").join(" ")}`}
                        </Show>
                    </span>
                </div>
                <button type="button" class={styles.quit} onClick={() => setAsking(true)} aria-label="Quit">
                    <Icon name="x" size={22} />
                </button>
                <QuitConfirm
                    open={asking()}
                    title="Leave the lesson?"
                    detail="You'll start this lesson from the beginning next time."
                    end="Leave lesson"
                    onKeep={() => setAsking(false)}
                    onRestart={p.onRestart}
                    onEnd={p.onQuit}
                />
            </div>
            <DigitList entries={entries()} cursor={typedFrom() + state().typed} group={profile.digitGroup} />
            <Keypad
                grid={keypadGrid(profile.keypad, profile.zero)}
                look={keypadLook(profile)}
                onDigit={digit}
                disabled={asking()}
                overlay={
                    <Show when={shown()}>
                        {(range) => (
                            <PatternOverlay
                                digits={pi.slice(range().from, range().to)}
                                from={range().from}
                                breaks={p.session.breaks}
                                lit={lit()}
                                typed={state().phase === "watch" ? 0 : shownTyped()}
                            />
                        )}
                    </Show>
                }
            />
        </div>
    );
}

export default function LessonRun(p: LessonRunProps): JSX.Element {
    return <Restartable>{(restart) => <Attempt {...p} onRestart={restart} />}</Restartable>;
}
