import {
    creditedDigits,
    isNewBest,
    keypadGrid,
    type LevelGain,
    levelGain,
    type RunEvent,
    type RunRecord,
    rankedRunConfig,
    usualPace,
} from "@spidrun/core";
import { createSignal, type JSX, Match, onCleanup, Show, Switch } from "solid-js";

import DigitList from "../components/DigitList/DigitList";
import Icon from "../components/Icon/Icon";
import Keypad, { useKeyboardInput } from "../components/Keypad/Keypad";
import LoadStatus from "../components/LoadStatus/LoadStatus";
import Page from "../components/Page/Page";
import QuitConfirm from "../components/QuitConfirm/QuitConfirm";
import RunHud from "../components/RunHud/RunHud";
import { createWebFeedback, type Feedback, streakSounder } from "../lib/feedback";
import { useAppState } from "../state/AppState";
import { type Clock, createRunController, systemClock } from "../state/runController";
import styles from "./Ranked.module.scss";
import Results from "./Results";

const NOW_REFRESH_MS = 200;

interface RankedProps {
    clock?: Clock;
    feedback?: Feedback;
}

interface RunProps {
    clock: Clock;
    feedback: Feedback;
    threshold: number;
    pbSplits: number[] | null;
    /** `left` is true when the run ended because the screen went away. */
    onFinished(record: RunRecord, left: boolean): void;
    onAbandoned(): void;
}

interface Before {
    threshold: number;
    pbBefore: RunRecord | null;
    bestSegmentsBefore: number[];
    /** Whether today was already done when the run started. */
    doneBefore: boolean;
}

interface Finished extends Omit<Before, "threshold"> {
    record: RunRecord;
    gain: LevelGain;
}

function Run(p: RunProps): JSX.Element {
    const app = useAppState();
    const pi = app.pi();

    if (pi === undefined) {
        return <p>Loading pi...</p>;
    }

    const profile = app.profile;
    // Taken once at the start, so this run doesn't shift its own baseline.
    const pace = usualPace(app.runs(), "ranked");
    const [now, setNow] = createSignal(p.clock.now());

    const controller = createRunController({
        pi,
        config: rankedRunConfig({ inputStyle: profile().inputStyle, idleTimeoutMs: profile().idleTimeoutMs }),
        clock: p.clock,
        rollover: profile().rollover,
        threshold: p.threshold,
        onFinished: (record) => p.onFinished(record, leaving),
    });

    let leaving = false;

    const runway = controller.state().config.inputStyle === "runway";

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

    const sounder = streakSounder(p.feedback);

    controller.onEvents((events: RunEvent[]) => {
        sounder(controller.state().events);

        for (const event of events) {
            if (event.type === "correct") {
                p.feedback.key(true);
            } else if (event.type === "wrong") {
                p.feedback.key(false);
            } else if (event.type === "lifeLost") {
                p.feedback.lifeLost();
            } else if (event.type === "milestone") {
                p.feedback.milestone(event.tier);
            }
        }
    });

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

    useKeyboardInput(
        {
            digit: controller.digit,
            backspace: runway ? controller.backspace : undefined,
            submit: runway ? controller.submit : undefined,
            quit,
        },
        () => !asking(),
    );

    return (
        <div class={styles.run}>
            <div class={styles.top}>
                <RunHud
                    state={controller.state()}
                    now={now}
                    timer={profile().timer}
                    pbSplits={p.pbSplits}
                    goal={profile().goal}
                    usualPace={pace}
                    goalProgress={profile().showGoalProgress}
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
                    onEnd={endRun}
                />
            </div>
            <DigitList
                entries={controller.state().entries}
                buffer={controller.state().buffer}
                cursor={controller.state().cursor}
                group={profile().digitGroup}
                showLeadingThree
            />
            <Keypad
                grid={keypadGrid(profile().keypad)}
                size={profile().keypadSize}
                hand={profile().keypadHand}
                onDigit={controller.digit}
                disabled={asking()}
                onBackspace={runway ? controller.backspace : undefined}
                onSubmit={runway ? controller.submit : undefined}
            />
        </div>
    );
}

export default function Ranked(p: RankedProps): JSX.Element {
    const app = useAppState();
    const clock = p.clock ?? systemClock;
    const feedback =
        p.feedback ??
        createWebFeedback({ sound: () => app.profile().sound, haptics: () => app.profile().haptics });

    const [running, setRunning] = createSignal<Before | null>(null);
    const [finished, setFinished] = createSignal<Finished | null>(null);

    const start = (): void => {
        if (!app.loaded()) {
            return;
        }

        setFinished(null);
        setRunning({
            threshold: app.threshold(),
            pbBefore: app.pb(),
            bestSegmentsBefore: app.bestSegments(),
            doneBefore: app.todaySummary().done,
        });
    };

    const onFinished = (record: RunRecord, left: boolean): void => {
        const before = running();
        const pbBefore = before?.pbBefore ?? null;

        if (!left) {
            feedback.runEnded(isNewBest(record, pbBefore) ? "best" : "done");
        }

        const gain = levelGain(app.xp(), creditedDigits(record));

        app.saveRun(record);
        setFinished({
            record,
            gain,
            pbBefore,
            bestSegmentsBefore: before?.bestSegmentsBefore ?? [],
            doneBefore: before?.doneBefore ?? false,
        });
        setRunning(null);
    };

    return (
        <Switch>
            <Match when={finished()}>
                {(result) => (
                    <Results
                        record={result().record}
                        pbBefore={result().pbBefore}
                        bestSegmentsBefore={result().bestSegmentsBefore}
                        doneBefore={result().doneBefore}
                        gain={result().gain}
                        feedback={feedback}
                        onContinue={() => setFinished(null)}
                    />
                )}
            </Match>
            <Match when={running()}>
                {(run) => (
                    <Run
                        clock={clock}
                        feedback={feedback}
                        threshold={run().threshold}
                        pbSplits={run().pbBefore?.splits ?? null}
                        onFinished={onFinished}
                        onAbandoned={() => setRunning(null)}
                    />
                )}
            </Match>
            <Match when={true}>
                <Page title="Ranked">
                    <dl class={styles.facts}>
                        <div>
                            <dt>Today's threshold</dt>
                            <dd data-threshold>{app.threshold()}</dd>
                        </div>
                        <div>
                            <dt>Personal best</dt>
                            <dd data-pb>{app.pb()?.digits ?? "none yet"}</dd>
                        </div>
                        <div>
                            <dt>Input style</dt>
                            <dd>{app.profile().inputStyle}</dd>
                        </div>
                    </dl>
                    <Show when={app.pi() === undefined}>
                        <p class={styles.note}>Loading pi...</p>
                    </Show>
                    <LoadStatus />
                    <button
                        type="button"
                        data-variant="primary"
                        disabled={app.pi() === undefined || !app.loaded()}
                        onClick={start}
                    >
                        Start
                    </button>
                </Page>
            </Match>
        </Switch>
    );
}
