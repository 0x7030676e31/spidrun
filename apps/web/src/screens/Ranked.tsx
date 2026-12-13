import {
    keypadGrid,
    personalBest,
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
    onFinished(record: RunRecord): void;
    onAbandoned(): void;
}

interface Finished {
    record: RunRecord;
    pbBefore: RunRecord | null;
    bestSegmentsBefore: number[];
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
        onFinished: p.onFinished,
    });

    const runway = controller.state().config.inputStyle === "runway";

    const stopRefresh = p.clock.setInterval(() => setNow(p.clock.now()), NOW_REFRESH_MS);

    onCleanup(() => {
        stopRefresh();

        const { startedAt, endedAt } = controller.state();

        if (startedAt !== null && endedAt === null) {
            controller.quit();
        }

        controller.dispose();
    });

    const sounder = streakSounder(p.feedback);

    controller.onEvents((events: RunEvent[]) => {
        sounder(controller.state().entries);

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

    const quit = (): void => {
        const neverStarted = controller.state().startedAt === null;

        controller.quit();

        if (neverStarted) {
            p.onAbandoned();
        }
    };

    useKeyboardInput(
        {
            digit: controller.digit,
            backspace: runway ? controller.backspace : undefined,
            submit: runway ? controller.submit : undefined,
            quit,
        },
        () => true,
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

    const [running, setRunning] = createSignal<{
        threshold: number;
        pbBefore: RunRecord | null;
        bestSegmentsBefore: number[];
    } | null>(null);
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
        });
    };

    const onFinished = (record: RunRecord): void => {
        const pbBefore = running()?.pbBefore ?? null;
        const isBest = record.digits > 0 && personalBest(pbBefore ? [pbBefore, record] : [record]) === record;

        feedback.runEnded(isBest ? "best" : "done");
        const before = running();

        app.saveRun(record);
        setFinished({
            record,
            pbBefore: before?.pbBefore ?? null,
            bestSegmentsBefore: before?.bestSegmentsBefore ?? [],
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
                        onAgain={() => setFinished(null)}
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
