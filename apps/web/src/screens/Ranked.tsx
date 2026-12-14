import {
    bestSegments,
    countsAsRanked,
    type EndReason,
    IDLE_TIMEOUT_DEFAULT_MS,
    isNewBest,
    keypadGrid,
    type LevelGain,
    levelGain,
    meterAt,
    noMercyRunConfig,
    personalBest,
    type RankedMode,
    type RunEvent,
    type RunRecord,
    rankedRunConfig,
    recordStats,
    usualPace,
    xpOfRun,
} from "@spidrun/core";
import { createMemo, createSignal, For, type JSX, Match, onCleanup, Show, Switch } from "solid-js";

import DigitList from "../components/DigitList/DigitList";
import Icon from "../components/Icon/Icon";
import Keypad, { keypadLook, useKeyboardInput } from "../components/Keypad/Keypad";
import LoadStatus from "../components/LoadStatus/LoadStatus";
import MeterBar from "../components/MeterBar/MeterBar";
import Page from "../components/Page/Page";
import ProgressTrack from "../components/ProgressTrack/ProgressTrack";
import QuitConfirm from "../components/QuitConfirm/QuitConfirm";
import Restartable from "../components/Restartable/Restartable";
import Rho from "../components/Rho/Rho";
import RunHud from "../components/RunHud/RunHud";
import StreakCelebration from "../components/StreakCelebration/StreakCelebration";
import { type Celebration, celebrationFor } from "../lib/celebration";
import { createProfileFeedback, type Feedback, streakSounder } from "../lib/feedback";
import { formatDay } from "../lib/format";
import { readString, writeString } from "../lib/storage";
import { swapView } from "../lib/transitions";
import { useAppState } from "../state/AppState";
import { type Clock, createRunController, systemClock } from "../state/runController";
import styles from "./Ranked.module.scss";
import Results from "./Results";

const NOW_REFRESH_MS = 200;
/** Often enough for the time-left bar to read true between frames. */
const METER_REFRESH_MS = 50;
export const RANKED_MODE_KEY = "spidrun:rankedMode";

export function storedRankedMode(): RankedMode {
    return readString(RANKED_MODE_KEY) === "noMercy" ? "noMercy" : "ranked";
}

interface RankedProps {
    clock?: Clock;
    feedback?: Feedback;
}

interface RunProps {
    mode: RankedMode;
    clock: Clock;
    feedback: Feedback;
    threshold: number;
    pbSplits: number[] | null;
    /** `left` is true when the run ended because the screen went away. */
    onFinished(record: RunRecord, left: boolean, reason: EndReason | null): void;
    onAbandoned(): void;
    /** Starts a fresh run in place of this one, which is thrown away. */
    onRestart(): void;
}

interface Before {
    mode: RankedMode;
    threshold: number;
    pbBefore: RunRecord | null;
    bestSegmentsBefore: number[];
    /** Whether today was already done when the run started. */
    doneBefore: boolean;
}

interface Finished extends Omit<Before, "threshold" | "mode"> {
    record: RunRecord;
    gain: LevelGain;
    reason: EndReason | null;
}

function Run(p: RunProps): JSX.Element {
    const app = useAppState();
    const pi = app.pi();

    if (pi === undefined) {
        return <p>Loading pi...</p>;
    }

    const profile = app.profile;
    // Taken once at the start, so this run doesn't shift its own baseline.
    const pace = usualPace(app.runs(), p.mode);
    const [now, setNow] = createSignal(p.clock.now());

    const controller = createRunController({
        pi,
        config:
            p.mode === "noMercy"
                ? noMercyRunConfig({ inputStyle: profile().inputStyle })
                : rankedRunConfig({
                      inputStyle: profile().inputStyle,
                      idleTimeoutMs: IDLE_TIMEOUT_DEFAULT_MS,
                  }),
        clock: p.clock,
        rollover: profile().rollover,
        threshold: p.threshold,
        onFinished: (record) => {
            if (!discarded) {
                p.onFinished(record, leaving, endReason());
            }
        },
    });

    let leaving = false;
    // Set on restart, so the run being thrown away is neither saved nor shown.
    let discarded = false;

    const runway = controller.state().config.inputStyle === "runway";
    const metered = controller.state().config.meter === true;

    function endReason(): EndReason | null {
        const ended = [...controller.state().events].reverse().find((event) => event.type === "ended");

        return ended?.type === "ended" ? ended.reason : null;
    }

    const stopRefresh = p.clock.setInterval(
        () => {
            setNow(p.clock.now());

            // The bar shows empty at once, so the run should end at once too.
            if (metered) {
                controller.tick();
            }
        },
        metered ? METER_REFRESH_MS : NOW_REFRESH_MS,
    );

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

    const restart = (): void => {
        discarded = true;
        setAsking(false);
        p.onRestart();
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
                    onRestart={restart}
                    onEnd={endRun}
                />
                <Show when={metered}>
                    <MeterBar class={styles.meter} value={() => meterAt(controller.state(), now())} />
                </Show>
            </div>
            <DigitList
                entries={controller.state().entries}
                buffer={controller.state().buffer}
                cursor={controller.state().cursor}
                group={profile().digitGroup}
                showLeadingThree
            />
            <Keypad
                grid={keypadGrid(profile().keypad, profile().zero)}
                look={keypadLook(profile())}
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
    const feedback = p.feedback ?? createProfileFeedback(app.profile);

    const [running, setRunning] = createSignal<Before | null>(null);
    const [finished, setFinished] = createSignal<Finished | null>(null);
    const [celebration, setCelebration] = createSignal<Celebration | null>(null);

    const start = (mode: RankedMode): void => {
        if (!app.loaded()) {
            return;
        }

        swapView("forward", () => {
            setFinished(null);
            setRunning({
                mode,
                threshold: app.threshold(),
                pbBefore: personalBest(app.runs(), mode),
                bestSegmentsBefore: bestSegments(app.runs(), mode),
                doneBefore: app.todaySummary().done,
            });
        });
    };

    const onFinished = (record: RunRecord, left: boolean, reason: EndReason | null): void => {
        const before = running();
        const pbBefore = before?.pbBefore ?? null;

        const celebrating = left ? null : celebrationFor(app, record, before?.doneBefore ?? false);

        // The celebration's fanfare replaces the end chime, so the two don't sound at once.
        if (celebrating !== null) {
            feedback.fanfare();
        } else if (!left) {
            feedback.runEnded(isNewBest(record, pbBefore) ? "best" : "done");
        }

        const gain = levelGain(app.xp(), xpOfRun(record));

        app.saveRun(record);
        swapView("fade", () => {
            setCelebration(celebrating);
            setFinished({
                record,
                gain,
                pbBefore,
                bestSegmentsBefore: before?.bestSegmentsBefore ?? [],
                doneBefore: before?.doneBefore ?? false,
                reason,
            });
            setRunning(null);
        });
    };

    return (
        <Switch>
            <Match when={celebration()}>
                {(c) => (
                    <StreakCelebration
                        streak={c().streak}
                        week={c().week}
                        onContinue={() => swapView("fade", () => setCelebration(null))}
                    />
                )}
            </Match>
            <Match when={finished()}>
                {(result) => (
                    <Results
                        record={result().record}
                        pbBefore={result().pbBefore}
                        bestSegmentsBefore={result().bestSegmentsBefore}
                        doneBefore={result().doneBefore}
                        gain={result().gain}
                        endReason={result().reason}
                        feedback={feedback}
                        onContinue={() => swapView("back", () => setFinished(null))}
                    />
                )}
            </Match>
            <Match when={running()}>
                {(run) => (
                    <Restartable>
                        {(restart) => (
                            <Run
                                mode={run().mode}
                                clock={clock}
                                feedback={feedback}
                                threshold={run().threshold}
                                pbSplits={run().pbBefore?.splits ?? null}
                                onFinished={onFinished}
                                onAbandoned={() => swapView("back", () => setRunning(null))}
                                onRestart={restart}
                            />
                        )}
                    </Restartable>
                )}
            </Match>
            <Match when={true}>
                <RankedStart onStart={start} />
            </Match>
        </Switch>
    );
}

const RECENT_RUNS = 5;

const MODE_CHOICES: { mode: RankedMode; title: string; rule: (threshold: number) => string }[] = [
    {
        mode: "ranked",
        title: "Ranked",
        rule: (threshold) => `3 lives. Reach ${threshold} ${threshold === 1 ? "digit" : "digits"} today.`,
    },
    { mode: "noMercy", title: "No Mercy", rule: () => "1 mistake ends it. Keep the bar up." },
];

/** Before a run: pick the mode, see how it has gone, start. */
function RankedStart(p: { onStart(mode: RankedMode): void }): JSX.Element {
    const app = useAppState();
    const [mode, setMode] = createSignal<RankedMode>(storedRankedMode());
    const choose = (next: RankedMode): void => {
        setMode(next);
        writeString(RANKED_MODE_KEY, next);
    };

    const runs = createMemo(() =>
        app
            .runs()
            .filter((run) => run.mode === mode())
            .sort((a, b) => b.createdAt - a.createdAt),
    );
    const best = (): number | null => personalBest(app.runs(), mode())?.digits ?? null;
    // Ranked's today is the day's target, which No mercy runs count toward too.
    const countsToday = (run: RunRecord): boolean =>
        mode() === "ranked" ? countsAsRanked(run.mode) : run.mode === mode();
    const today = createMemo(() => {
        let best: number | null = null;

        for (const run of app.runs()) {
            if (run.localDay === app.today() && countsToday(run)) {
                best = Math.max(best ?? 0, run.digits);
            }
        }

        return best;
    });
    const noMercy = () => mode() === "noMercy";
    const score = (value: number | null) => value?.toLocaleString("en-US") ?? "—";

    return (
        <Page
            title="Ranked"
            aside={
                <Show when={noMercy()} fallback={<Rho mood="running" size={56} />}>
                    <span class={styles.mercyMark}>
                        <Icon name="timer" size={28} stroke={2.25} />
                    </span>
                </Show>
            }
        >
            <fieldset class={styles.modes}>
                <legend class={styles.visuallyHidden}>Mode</legend>
                <For each={MODE_CHOICES}>
                    {(choice) => (
                        <label
                            class={styles.mode}
                            data-mode={choice.mode}
                            data-selected={mode() === choice.mode ? "" : undefined}
                        >
                            <input
                                type="radio"
                                name="ranked-mode"
                                checked={mode() === choice.mode}
                                onChange={() => choose(choice.mode)}
                            />
                            <span class={styles.modeTitle}>
                                <Icon name={choice.mode === "noMercy" ? "timer" : "trophy"} size={18} />
                                {choice.title}
                            </span>
                            <span class={styles.modeRule}>{choice.rule(app.threshold())}</span>
                        </label>
                    )}
                </For>
            </fieldset>

            <Show when={noMercy()}>
                <section class={styles.mercyRules} aria-label="No Mercy rules">
                    <div class={styles.mercyHeader}>
                        <span>
                            <Icon name="heart" size={17} /> One life
                        </span>
                        <span class={styles.mercySegments} aria-hidden="true">
                            <i />
                            <i />
                            <i />
                            <i />
                        </span>
                    </div>
                    <p>Correct digits refill the meter. An empty meter ends the run.</p>
                </section>
            </Show>
            <section class={styles.stats} data-ranked-stats data-mode={mode()} aria-label="Run records">
                <dl>
                    <div>
                        <dt>Personal best</dt>
                        <dd>{score(best())}</dd>
                    </div>
                    <div>
                        <dt>Today</dt>
                        <dd>
                            {score(today())}
                            <Show when={!noMercy() && app.todaySummary().done}>
                                <Icon name="check" size={18} stroke={3} />
                            </Show>
                        </dd>
                    </div>
                </dl>
                <Show
                    when={!noMercy()}
                    fallback={
                        <Show when={runs().length === 0}>
                            <p>No runs yet</p>
                        </Show>
                    }
                >
                    <div class={styles.dailyTarget}>
                        <span>Daily target</span>
                        <strong>
                            {app.threshold().toLocaleString("en-US")}{" "}
                            {app.threshold() === 1 ? "digit" : "digits"}
                        </strong>
                    </div>
                    <ProgressTrack label="Daily ranked target" value={today() ?? 0} max={app.threshold()} />
                </Show>
            </section>
            <Show when={runs().length > 0}>
                <section class={styles.recent} data-ranked-recent aria-labelledby="ranked-recent">
                    <h2 id="ranked-recent">Recent</h2>
                    <ul>
                        <For each={runs().slice(0, RECENT_RUNS)}>
                            {(run) => (
                                <li>
                                    <span>{formatDay(run.localDay)}</span>
                                    <span>{run.digits} digits</span>
                                    <span>{recordStats(run).dps.toFixed(1)}/s</span>
                                </li>
                            )}
                        </For>
                    </ul>
                </section>
            </Show>

            <Show when={app.pi() === undefined}>
                <p class={styles.note}>Loading pi...</p>
            </Show>
            <LoadStatus />
            <div class={styles.go}>
                <button
                    type="button"
                    class={noMercy() ? styles.mercyStart : undefined}
                    data-variant={noMercy() ? undefined : "primary"}
                    disabled={app.pi() === undefined || !app.loaded()}
                    onClick={() => p.onStart(mode())}
                >
                    {noMercy() ? "Start No Mercy" : "Start"}
                </button>
                <p class={styles.input}>
                    <span>{app.profile().inputStyle === "runway" ? "Runway" : "Classic"} input</span> ·{" "}
                    <a href="/settings">Change</a>
                </p>
            </div>
        </Page>
    );
}
