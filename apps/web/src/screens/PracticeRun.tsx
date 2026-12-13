import {
    type Grid,
    keypadGrid,
    legendaryOutcome,
    mulberry32,
    type PiDigits,
    type Profile,
    type RunConfig,
    type RunRecord,
    type ScrambleMode,
    scrambledGrid,
    type TimerMode,
    usualPace,
} from "@spidrun/core";
import { createMemo, createSignal, type JSX, onCleanup } from "solid-js";

import DigitList from "../components/DigitList/DigitList";
import Icon from "../components/Icon/Icon";
import Keypad, { keypadLook, useKeyboardInput } from "../components/Keypad/Keypad";
import QuitConfirm from "../components/QuitConfirm/QuitConfirm";
import Restartable from "../components/Restartable/Restartable";
import RunHud from "../components/RunHud/RunHud";
import { type Feedback, streakSounder } from "../lib/feedback";
import { useAppState } from "../state/AppState";
import { type Clock, createRunController } from "../state/runController";
import styles from "./PracticeRun.module.scss";

const NOW_REFRESH_MS = 250;
const MS_PER_SEC = 1000;

export interface Session {
    pi: PiDigits;
    config: RunConfig;
    profile: Profile;
    scramble: ScrambleMode;
    hintDelaySec: number | null;
    timer: TimerMode;
    /** First of the digits shown faded before the run, or null for none. */
    contextFrom?: number | null;
}

interface PracticeRunProps {
    session: Session;
    clock: Clock;
    feedback: Feedback;
    onFinished(record: RunRecord): void;
    onAbandoned(): void;
}

function Attempt(p: PracticeRunProps & { onRestart(): void }): JSX.Element {
    const { pi, config, profile, scramble, hintDelaySec, timer } = p.session;
    const runStartedAt = p.clock.now();
    const rng = mulberry32(runStartedAt);
    const fixedGrid = (): Grid =>
        scramble === "off" ? keypadGrid(profile.keypad, profile.zero) : scrambledGrid(rng);
    const [grid, setGrid] = createSignal<Grid>(fixedGrid());
    const [now, setNow] = createSignal(runStartedAt);
    const lastDigit = config.endDigit ?? pi.length;
    const app = useAppState();
    const pace = usualPace(app.runs(), config.mode);
    const goalShown = config.mode === "practice" && config.startDigit === 1 && profile.showGoalProgress;

    const controller = createRunController({
        pi,
        config,
        clock: p.clock,
        rollover: profile.rollover,
        threshold: null,
        onFinished: (record) => {
            if (discarded) {
                return;
            }

            const passed = record.mode === "legendary" && legendaryOutcome(record).kind === "passed";

            if (!leaving) {
                p.feedback.runEnded(passed ? "best" : "done");
            }

            p.onFinished(record);
        },
    });

    const sounder = streakSounder(p.feedback);
    // Set when the screen goes away, so the quit that saves the run makes no sound.
    let leaving = false;
    // Set on restart, so the attempt being thrown away is neither saved nor sounded.
    let discarded = false;

    const stopRefresh = p.clock.setInterval(() => setNow(p.clock.now()), NOW_REFRESH_MS);

    onCleanup(() => {
        stopRefresh();
        leaving = true;

        const { startedAt, endedAt } = controller.state();

        if (startedAt !== null && endedAt === null) {
            controller.quit();
        }

        controller.dispose();
    });

    controller.onEvents((events) => {
        sounder(controller.state().events);

        for (const event of events) {
            if (event.type === "correct") {
                p.feedback.key(true);
            } else if (event.type === "wrong") {
                p.feedback.key(false);
            } else if (event.type === "milestone") {
                p.feedback.milestone(event.tier);
            }
        }
    });

    const digit = (d: number): void => {
        const before = controller.state();

        controller.digit(d);

        if (scramble === "perDigit" && controller.state() !== before) {
            setGrid(scrambledGrid(rng));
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
        { digit, backspace: controller.backspace, submit: controller.submit, quit },
        () => !asking(),
    );

    const hint = createMemo((): number | null => {
        const state = controller.state();
        const next = state.cursor + state.buffer.length;

        if (hintDelaySec === null || state.endedAt !== null || next > lastDigit) {
            return null;
        }

        const idleMs = now() - (state.lastInputAt ?? runStartedAt);

        return idleMs >= hintDelaySec * MS_PER_SEC ? pi.at(next) : null;
    });

    const runway = config.inputStyle === "runway";
    const context = () => {
        const from = p.session.contextFrom ?? null;

        return from === null || from >= config.startDigit
            ? undefined
            : { from, digits: pi.slice(from, config.startDigit - 1) };
    };

    return (
        <div class={styles.run}>
            <div class={styles.top}>
                <RunHud
                    state={controller.state()}
                    now={now}
                    timer={timer}
                    pbSplits={null}
                    goal={goalShown ? profile.goal : null}
                    usualPace={pace}
                    goalProgress={goalShown}
                />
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
            <DigitList
                entries={controller.state().entries}
                buffer={controller.state().buffer}
                cursor={controller.state().cursor}
                group={profile.digitGroup}
                hint={hint()}
                showLeadingThree
                context={context()}
            />
            <Keypad
                grid={grid()}
                look={keypadLook(profile)}
                onDigit={digit}
                disabled={asking()}
                onBackspace={controller.backspace}
                onSubmit={runway ? controller.submit : undefined}
            />
        </div>
    );
}

/** A session whose hint, scramble and timer come from the profile as it is right now. */
export function profileSession(pi: PiDigits, profile: Profile, config: RunConfig): Session {
    return {
        pi,
        profile,
        config,
        scramble: profile.scramble,
        hintDelaySec: profile.hintDelaySec,
        timer: profile.timer,
    };
}

export default function PracticeRun(p: PracticeRunProps): JSX.Element {
    return <Restartable>{(restart) => <Attempt {...p} onRestart={restart} />}</Restartable>;
}
