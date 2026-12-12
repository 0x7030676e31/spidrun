import {
    type Grid,
    HINT_DELAY_MAX_SEC,
    keypadGrid,
    mulberry32,
    type PiDigits,
    type PracticeSetupError,
    type Profile,
    practiceRunConfig,
    practiceSetupError,
    type RunConfig,
    type RunRecord,
    recordStats,
    type ScrambleMode,
    scrambledGrid,
    type TimerMode,
} from "@spidrun/core";
import { createMemo, createSignal, type JSX, Match, onCleanup, Show, Switch } from "solid-js";

import DigitList from "../components/DigitList/DigitList";
import Keypad, { useKeyboardInput } from "../components/Keypad/Keypad";
import RunHud from "../components/RunHud/RunHud";
import { createWebFeedback, type Feedback } from "../lib/feedback";
import { useAppState } from "../state/AppState";
import { type Clock, createRunController, systemClock } from "../state/runController";
import styles from "./Practice.module.scss";

const NOW_REFRESH_MS = 250;
const MS_PER_SEC = 1000;

const ERROR_MESSAGES: Record<PracticeSetupError, string> = {
    badStart: "Start digit must be a whole number within the available digits",
    badEnd: "End digit must be a whole number from the start digit to the last available digit",
    badHintDelay: `Hint delay must be a whole number of seconds from 1 to ${HINT_DELAY_MAX_SEC}`,
};

interface PracticeProps {
    clock?: Clock;
    feedback?: Feedback;
}

interface Session {
    pi: PiDigits;
    config: RunConfig;
    profile: Profile;
    scramble: ScrambleMode;
    hintDelaySec: number | null;
    timer: TimerMode;
}

interface RunProps {
    session: Session;
    clock: Clock;
    feedback: Feedback;
    onFinished(record: RunRecord): void;
    onAbandoned(): void;
}

function Run(p: RunProps): JSX.Element {
    const { pi, config, profile, scramble, hintDelaySec, timer } = p.session;
    const runStartedAt = p.clock.now();
    const rng = mulberry32(runStartedAt);
    const fixedGrid = (): Grid => (scramble === "off" ? keypadGrid(profile.keypad) : scrambledGrid(rng));
    const [grid, setGrid] = createSignal<Grid>(fixedGrid());
    const [now, setNow] = createSignal(runStartedAt);
    const lastDigit = config.endDigit ?? pi.length;

    const controller = createRunController({
        pi,
        config,
        clock: p.clock,
        rollover: profile.rollover,
        threshold: null,
        onFinished: p.onFinished,
    });

    const stopRefresh = p.clock.setInterval(() => setNow(p.clock.now()), NOW_REFRESH_MS);

    onCleanup(() => {
        stopRefresh();

        const { startedAt, endedAt } = controller.state();

        if (startedAt !== null && endedAt === null) {
            controller.quit();
        }

        controller.dispose();
    });

    controller.onEvents((events) => {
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

    const quit = (): void => {
        const neverStarted = controller.state().startedAt === null;

        controller.quit();

        if (neverStarted) {
            p.onAbandoned();
        }
    };

    useKeyboardInput({ digit, backspace: controller.backspace, submit: controller.submit, quit }, () => true);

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

    return (
        <div class={styles.run}>
            <RunHud state={controller.state()} now={now} timer={timer} pbSplits={null} goal={null} />
            <DigitList
                entries={controller.state().entries}
                buffer={controller.state().buffer}
                cursor={controller.state().cursor}
                group={profile.digitGroup}
                hint={hint()}
                showLeadingThree
            />
            <button type="button" class={styles.quit} onClick={quit}>
                Quit
            </button>
            <Keypad
                grid={grid()}
                size={profile.keypadSize}
                hand={profile.keypadHand}
                onDigit={digit}
                onBackspace={controller.backspace}
                onSubmit={runway ? controller.submit : undefined}
            />
        </div>
    );
}

export default function Practice(p: PracticeProps): JSX.Element {
    const app = useAppState();
    const clock = p.clock ?? systemClock;
    const feedback =
        p.feedback ??
        createWebFeedback({ sound: () => app.profile().sound, haptics: () => app.profile().haptics });

    const initial = app.profile();
    const [startDigit, setStartDigit] = createSignal("1");
    const [endDigit, setEndDigit] = createSignal("");
    const [scramble, setScramble] = createSignal<ScrambleMode>(initial.scramble);
    const [hintDelay, setHintDelay] = createSignal(
        initial.hintDelaySec === null ? "" : String(initial.hintDelaySec),
    );
    const [timer, setTimer] = createSignal<TimerMode>(initial.timer);
    const [session, setSession] = createSignal<Session | null>(null);
    const [finished, setFinished] = createSignal<RunRecord | null>(null);

    const setup = () => ({
        startDigit: Number(startDigit()),
        endDigit: endDigit().trim() === "" ? null : Number(endDigit()),
        hintDelaySec: hintDelay().trim() === "" ? null : Number(hintDelay()),
    });
    const problem = (): PracticeSetupError | null => {
        const pi = app.pi();

        return pi === undefined ? null : practiceSetupError(setup(), pi.length);
    };

    const start = (): void => {
        const pi = app.pi();

        if (pi === undefined || problem() !== null) {
            return;
        }

        const options = setup();
        const profile = app.profile();

        setFinished(null);
        setSession({
            pi,
            profile,
            scramble: scramble(),
            hintDelaySec: options.hintDelaySec,
            timer: timer(),
            config: practiceRunConfig({
                mode: "practice",
                inputStyle: profile.inputStyle,
                startDigit: options.startDigit,
                endDigit: options.endDigit,
                chunkTarget: null,
            }),
        });
    };

    const onFinished = (record: RunRecord): void => {
        app.saveRun(record);
        setFinished(record);
        setSession(null);
    };

    return (
        <Switch>
            <Match when={finished()}>
                {(record) => (
                    <div class={styles.summary}>
                        <h1 data-result="digits">{record().digits}</h1>
                        <p data-result="accuracy">{Math.round(recordStats(record()).accuracy * 100)}%</p>
                        <button type="button" onClick={() => setFinished(null)}>
                            Again
                        </button>
                    </div>
                )}
            </Match>
            <Match when={session()}>
                {(current) => (
                    <Run
                        session={current()}
                        clock={clock}
                        feedback={feedback}
                        onFinished={onFinished}
                        onAbandoned={() => setSession(null)}
                    />
                )}
            </Match>
            <Match when={true}>
                <form
                    class={styles.setup}
                    onSubmit={(event) => {
                        event.preventDefault();
                        start();
                    }}
                >
                    <h1>Practice</h1>
                    <label>
                        Start digit
                        <input
                            type="number"
                            name="start"
                            value={startDigit()}
                            onInput={(event) => setStartDigit(event.currentTarget.value)}
                        />
                    </label>
                    <label>
                        End digit (optional)
                        <input
                            type="number"
                            name="end"
                            value={endDigit()}
                            onInput={(event) => setEndDigit(event.currentTarget.value)}
                        />
                    </label>
                    <label>
                        Scramble
                        <select
                            name="scramble"
                            value={scramble()}
                            onChange={(event) => setScramble(event.currentTarget.value as ScrambleMode)}
                        >
                            <option value="off">Off</option>
                            <option value="perRun">Once per run</option>
                            <option value="perDigit">After every digit</option>
                        </select>
                    </label>
                    <label>
                        Hint delay in seconds (empty for off)
                        <input
                            type="number"
                            name="hint"
                            value={hintDelay()}
                            onInput={(event) => setHintDelay(event.currentTarget.value)}
                        />
                    </label>
                    <label>
                        Timer
                        <select
                            name="timer"
                            value={timer()}
                            onChange={(event) => setTimer(event.currentTarget.value as TimerMode)}
                        >
                            <option value="live">Live</option>
                            <option value="end">At the end</option>
                        </select>
                    </label>
                    <Show when={problem()}>{(code) => <p role="alert">{ERROR_MESSAGES[code()]}</p>}</Show>
                    <Show when={app.pi() === undefined}>
                        <p>Loading pi...</p>
                    </Show>
                    <button type="submit" disabled={app.pi() === undefined || problem() !== null}>
                        Start
                    </button>
                </form>
            </Match>
        </Switch>
    );
}
