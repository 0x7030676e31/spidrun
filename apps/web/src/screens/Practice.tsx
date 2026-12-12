import {
    HINT_DELAY_MAX_SEC,
    type PracticeSetupError,
    practiceRunConfig,
    practiceSetupError,
    type RunRecord,
    recordStats,
    type ScrambleMode,
    type TimerMode,
} from "@spidrun/core";
import { createSignal, type JSX, Match, Show, Switch } from "solid-js";

import LoadStatus from "../components/LoadStatus/LoadStatus";
import Page, { TRAIN } from "../components/Page/Page";
import { createWebFeedback, type Feedback } from "../lib/feedback";
import { useAppState } from "../state/AppState";
import { type Clock, systemClock } from "../state/runController";
import styles from "./Practice.module.scss";
import PracticeRun, { type Session } from "./PracticeRun";

const ERROR_MESSAGES: Record<PracticeSetupError, string> = {
    badStart: "Start digit must be a whole number within the available digits",
    badEnd: "End digit must be a whole number from the start digit to the last available digit",
    badHintDelay: `Hint delay must be a whole number of seconds from 1 to ${HINT_DELAY_MAX_SEC}`,
};

interface PracticeProps {
    clock?: Clock;
    feedback?: Feedback;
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

        if (pi === undefined || !app.loaded() || problem() !== null) {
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
                        <div class={styles.hero}>
                            <h1 data-result="digits">{record().digits}</h1>
                            <span class={styles.caption}>digits</span>
                        </div>
                        <p class={styles.accuracy}>
                            <span data-result="accuracy">
                                {Math.round(recordStats(record()).accuracy * 100)}%
                            </span>{" "}
                            accuracy
                        </p>
                        <button type="button" data-variant="primary" onClick={() => setFinished(null)}>
                            Again
                        </button>
                    </div>
                )}
            </Match>
            <Match when={session()}>
                {(current) => (
                    <PracticeRun
                        session={current()}
                        clock={clock}
                        feedback={feedback}
                        onFinished={onFinished}
                        onAbandoned={() => setSession(null)}
                    />
                )}
            </Match>
            <Match when={true}>
                <Page title="Practice" back={TRAIN}>
                    <form
                        class={styles.setup}
                        onSubmit={(event) => {
                            event.preventDefault();
                            start();
                        }}
                    >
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
                        <LoadStatus />
                        <button
                            type="submit"
                            disabled={app.pi() === undefined || !app.loaded() || problem() !== null}
                        >
                            Start
                        </button>
                    </form>
                </Page>
            </Match>
        </Switch>
    );
}
