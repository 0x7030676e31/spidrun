import {
    addDays,
    challengeConfig,
    challengeWindow,
    creditedDigits,
    dailyChallengePrompts,
    type LevelGain,
    levelGain,
    type PiDigits,
    passesNeeded,
    type RunRecord,
    type SequenceConfig,
    type SequenceResult,
} from "@spidrun/core";
import { createSignal, For, type JSX, Match, Show, Switch } from "solid-js";

import Icon from "../components/Icon/Icon";
import LoadStatus from "../components/LoadStatus/LoadStatus";
import Page from "../components/Page/Page";
import Rho from "../components/Rho/Rho";
import StreakCelebration from "../components/StreakCelebration/StreakCelebration";
import { type Celebration, celebrationFor } from "../lib/celebration";
import { createProfileFeedback, type Feedback } from "../lib/feedback";
import { swapView } from "../lib/transitions";
import { useAppState } from "../state/AppState";
import { type Clock, systemClock } from "../state/runController";
import styles from "./Challenge.module.scss";
import SequenceRun, { SequenceSummary } from "./SequenceRun";

interface ChallengeProps {
    clock?: Clock;
    feedback?: Feedback;
}

export default function Challenge(p: ChallengeProps): JSX.Element {
    const app = useAppState();
    const clock = p.clock ?? systemClock;
    const feedback = p.feedback ?? createProfileFeedback(app.profile);

    const [run, setRun] = createSignal<{ pi: PiDigits; config: SequenceConfig } | null>(null);
    const [result, setResult] = createSignal<{ outcome: SequenceResult; gain: LevelGain } | null>(null);
    const [celebration, setCelebration] = createSignal<Celebration | null>(null);

    const attempts = (): number =>
        app.runs().filter((r) => r.mode === "challenge" && r.localDay === app.today()).length;

    const start = (): void => {
        const pi = app.pi();
        const user = app.user();

        if (pi === undefined || user === null || !app.loaded()) {
            return;
        }

        const prompts = dailyChallengePrompts(app.today(), user.uid, app.referenceBest());

        swapView("forward", () => {
            setResult(null);
            setRun({ pi, config: challengeConfig(prompts, app.profile().inputStyle) });
        });
    };

    const onFinished = (record: RunRecord, outcome: SequenceResult): void => {
        const gain = levelGain(app.xp(), creditedDigits(record));
        // The run has already sounded its pass, which carries the celebration too.
        const celebrating = celebrationFor(app, record, app.todaySummary().done);

        app.saveRun(record);
        swapView("fade", () => {
            setCelebration(celebrating);
            setResult({ outcome, gain });
            setRun(null);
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
            <Match when={result()}>
                {(finished) => (
                    <SequenceSummary
                        result={finished().outcome}
                        gain={finished().gain}
                        challenge
                        feedback={feedback}
                        onAgain={() => swapView("back", () => setResult(null))}
                    />
                )}
            </Match>
            <Match when={run()}>
                {(current) => (
                    <SequenceRun
                        pi={current().pi}
                        config={current().config}
                        mode="challenge"
                        clock={clock}
                        feedback={feedback}
                        onFinished={onFinished}
                        onAbandoned={() => swapView("back", () => setRun(null))}
                    />
                )}
            </Match>
            <Match when={app.user() === null}>
                <Page title="Daily challenge">
                    <p class={styles.status}>Sign in to take today's challenge</p>
                </Page>
            </Match>
            <Match when={app.user()}>
                {(user) => <ChallengeStart uid={user().uid} attempts={attempts()} onStart={start} />}
            </Match>
        </Switch>
    );
}

const WEEKDAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

/** Before a run: what today's challenge asks, and how the last week of them went. */
function ChallengeStart(p: { uid: string; attempts: number; onStart(): void }): JSX.Element {
    const app = useAppState();
    const prompts = () => dailyChallengePrompts(app.today(), p.uid, app.referenceBest());
    const length = (from: number, to: number): number => to - from + 1;
    const shown = () => {
        const first = prompts()[0];

        return first === undefined ? 0 : length(first.shownFrom, first.shownTo);
    };
    const answer = () => {
        const first = prompts()[0];

        return first === undefined ? 0 : length(first.answerFrom, first.answerTo);
    };
    const week = () =>
        Array.from({ length: 7 }, (_, i) => {
            const day = addDays(app.today(), i - 6);

            return {
                day,
                letter: WEEKDAY_LETTERS[new Date(`${day}T00:00:00Z`).getUTCDay()],
                passed: app.summaries().get(day)?.challengePassed === true,
            };
        });
    const passedToday = () => app.todaySummary().challengePassed;

    return (
        <Page title="Daily challenge" aside={<Rho mood={passedToday() ? "proud" : "thinking"} size={56} />}>
            <p class={styles.lead}>
                You see {shown()} digits of pi and type the {answer()} that come next. There is a new set each
                day.
            </p>
            <dl class={styles.facts} data-challenge-facts>
                <div>
                    <dt>Prompts</dt>
                    <dd>{prompts().length}</dd>
                </div>
                <div>
                    <dt>To pass</dt>
                    <dd>{passesNeeded(prompts().length)}</dd>
                </div>
                <div>
                    <dt>From digits</dt>
                    <dd>1–{challengeWindow(app.referenceBest())}</dd>
                </div>
            </dl>
            <section class={styles.card} aria-labelledby="challenge-week">
                <h2 id="challenge-week">Last 7 days</h2>
                <ol class={styles.week}>
                    <For each={week()}>
                        {(d) => (
                            <li
                                data-challenge-day={d.day}
                                data-passed={d.passed ? "" : undefined}
                                data-today={d.day === app.today() ? "" : undefined}
                                aria-label={`${d.day}: ${d.passed ? "passed" : "not passed"}`}
                            >
                                <span>
                                    <Show when={d.passed}>
                                        <Icon name="check" size={16} stroke={3} />
                                    </Show>
                                </span>
                                {d.letter}
                            </li>
                        )}
                    </For>
                </ol>
                <p class={styles.today}>
                    <strong data-status>{passedToday() ? "Passed today" : "Not passed yet"}</strong>
                    <span data-attempts>Attempts today: {p.attempts}</span>
                </p>
            </section>
            <Show when={app.pi() === undefined}>
                <p>Loading pi...</p>
            </Show>
            <LoadStatus />
            <button
                type="button"
                class={styles.start}
                data-variant="primary"
                disabled={app.pi() === undefined || !app.loaded()}
                onClick={p.onStart}
            >
                Start
            </button>
        </Page>
    );
}
