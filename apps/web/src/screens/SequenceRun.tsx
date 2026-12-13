import {
    keypadGrid,
    type LevelGain,
    type PiDigits,
    type RunRecord,
    type SequenceConfig,
    type SequenceResult,
    sequenceResult,
} from "@spidrun/core";
import { createSignal, For, type JSX, onCleanup, Show } from "solid-js";

import Icon from "../components/Icon/Icon";
import Keypad, { keypadLook, useKeyboardInput } from "../components/Keypad/Keypad";
import QuitConfirm from "../components/QuitConfirm/QuitConfirm";
import Restartable from "../components/Restartable/Restartable";
import CountUp from "../components/Reveal/CountUp";
import Reveal, { type RevealStage, Stage } from "../components/Reveal/Reveal";
import Rho, { finishMood, type RhoMood } from "../components/Rho/Rho";
import { StagedXpGain } from "../components/XpGain/XpGain";
import type { Feedback } from "../lib/feedback";
import { useAppState } from "../state/AppState";
import type { Clock } from "../state/runController";
import { createSequenceController } from "../state/sequenceController";
import styles from "./SequenceRun.module.scss";

const SUMMARY_STAGES: RevealStage[] = [{ ms: 1000 }, { ms: 300 }];

interface SequenceRunProps {
    pi: PiDigits;
    config: SequenceConfig;
    mode: "sequence" | "challenge";
    clock: Clock;
    feedback: Feedback;
    onFinished(record: RunRecord, result: SequenceResult): void;
    onAbandoned(): void;
}

function digitsBetween(pi: PiDigits, from: number, to: number): number[] {
    return Array.from({ length: to - from + 1 }, (_, i) => pi.at(from + i));
}

function Attempt(p: SequenceRunProps & { onRestart(): void }): JSX.Element {
    const app = useAppState();
    const profile = app.profile;
    const runway = (): boolean => p.config.inputStyle === "runway";

    // Set when the screen goes away, so the quit that saves the run makes no sound.
    let leaving = false;
    // Set on restart, so the attempt being thrown away is neither saved nor sounded.
    let discarded = false;
    const controller = createSequenceController({
        pi: p.pi,
        config: p.config,
        mode: p.mode,
        clock: p.clock,
        rollover: profile().rollover,
        onFinished: (record) => {
            if (discarded) {
                return;
            }

            const result = sequenceResult(controller.state());

            if (!leaving) {
                p.feedback.runEnded(result.challengePassed === true ? "best" : "done");
            }

            p.onFinished(record, result);
        },
    });

    onCleanup(() => {
        leaving = true;
        const { startedAt, endedAt } = controller.state();

        if (startedAt !== null && endedAt === null) {
            controller.quit();
        }

        controller.dispose();
    });

    const digit = (d: number): void => {
        const before = controller.state();

        controller.digit(d);

        const after = controller.state();

        if (after.mistakes.length > before.mistakes.length) {
            p.feedback.key(false);
        } else if (after.correctDigits > before.correctDigits) {
            p.feedback.key(true);
        }

        if (after.livesLeft !== before.livesLeft) {
            p.feedback.lifeLost();
        }
    };

    // A started run asks first; the run, and its clock, go on behind the question.
    const [asking, setAsking] = createSignal(false);
    const running = (): boolean =>
        controller.state().startedAt !== null && controller.state().endedAt === null;

    const quit = (): void => {
        if (running()) {
            setAsking(true);

            return;
        }

        const neverStarted = controller.state().startedAt === null;

        controller.quit();

        if (neverStarted) {
            p.onAbandoned();
        }
    };

    const endRun = (): void => {
        setAsking(false);
        controller.quit();
    };

    const restart = (): void => {
        discarded = true;
        setAsking(false);
        p.onRestart();
    };

    useKeyboardInput(
        {
            digit,
            backspace: runway() ? controller.backspace : undefined,
            submit: runway() ? controller.submit : undefined,
            quit,
        },
        () => !asking(),
    );

    const prompt = () => p.config.prompts[Math.min(controller.state().index, p.config.prompts.length - 1)];
    const shown = (): number[] => {
        const current = prompt();

        return current === undefined ? [] : digitsBetween(p.pi, current.shownFrom, current.shownTo);
    };
    const slots = (): { value: number | null; pending: boolean }[] => {
        const current = prompt();
        const state = controller.state();

        if (current === undefined) {
            return [];
        }

        const length = current.answerTo - current.answerFrom + 1;

        return Array.from({ length }, (_, i) => {
            const typed = state.typed[i];
            const buffered = state.buffer[i];

            return {
                value: typed ?? buffered ?? null,
                pending: typed === undefined && buffered !== undefined,
            };
        });
    };

    return (
        <div class={styles.run}>
            <div class={styles.top}>
                <p class={styles.progress} data-progress>
                    {Math.min(controller.state().index + 1, p.config.prompts.length)} /{" "}
                    {p.config.prompts.length}
                </p>
                <Show when={controller.state().livesLeft !== null}>
                    <p class={styles.lives} data-lives>
                        {controller.state().livesLeft}
                    </p>
                </Show>
                <button type="button" class={styles.quit} onClick={quit} aria-label="Quit">
                    <Icon name="x" size={22} />
                </button>
                <QuitConfirm
                    open={asking()}
                    title="End this run?"
                    detail="The clock keeps running while you decide."
                    end="End run"
                    onKeep={() => setAsking(false)}
                    onRestart={restart}
                    onEnd={endRun}
                />
            </div>
            <div class={styles.prompt}>
                <p class={styles.shown} data-shown>
                    {shown().join("")}
                </p>
                <p class={styles.answer} data-answer>
                    <For each={slots()}>
                        {(slot) => (
                            <span data-pending={slot.pending ? "" : undefined}>{slot.value ?? "_"}</span>
                        )}
                    </For>
                </p>
            </div>
            <Keypad
                grid={keypadGrid(profile().keypad, profile().zero)}
                look={keypadLook(profile())}
                onDigit={digit}
                disabled={asking()}
                onBackspace={runway() ? controller.backspace : undefined}
                onSubmit={runway() ? controller.submit : undefined}
            />
        </div>
    );
}

interface SequenceSummaryProps {
    result: SequenceResult;
    gain: LevelGain;
    challenge: boolean;
    feedback: Feedback;
    onAgain(): void;
}

export function SequenceSummary(p: SequenceSummaryProps): JSX.Element {
    const mood = (): RhoMood =>
        p.challenge && !p.result.challengePassed
            ? "oops"
            : finishMood(p.result.challengePassed === true, p.gain);

    return (
        <Reveal class={styles.summary} stages={SUMMARY_STAGES}>
            <Stage at={0} class={styles.top}>
                <Rho mood={mood()} size={96} />
                <p class={styles.score} data-result="score">
                    <CountUp value={p.result.passed} /> / {p.result.total}
                </p>
            </Stage>
            <Stage at={1} class={styles.after}>
                <Show when={p.challenge}>
                    <h1 data-result="verdict">{p.result.challengePassed ? "Passed" : "Not passed"}</h1>
                </Show>
                <StagedXpGain gain={p.gain} at={1} feedback={p.feedback} />
                <button type="button" data-variant="primary" onClick={p.onAgain}>
                    {p.challenge ? "Back" : "Again"}
                </button>
            </Stage>
        </Reveal>
    );
}

export default function SequenceRun(p: SequenceRunProps): JSX.Element {
    return <Restartable>{(restart) => <Attempt {...p} onRestart={restart} />}</Restartable>;
}
