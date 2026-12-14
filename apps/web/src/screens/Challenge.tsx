import {
    challengeConfig,
    creditedDigits,
    dailyChallengePrompts,
    type LevelGain,
    levelGain,
    type PiDigits,
    type RunRecord,
    type SequenceConfig,
    type SequenceResult,
} from "@spidrun/core";
import { createSignal, type JSX, Match, Show, Switch } from "solid-js";

import LoadStatus from "../components/LoadStatus/LoadStatus";
import Page from "../components/Page/Page";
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
            <Match when={true}>
                <Page title="Daily challenge">
                    <div class={styles.pre}>
                        <p class={styles.status} data-status>
                            {app.todaySummary().challengePassed ? "Passed today" : "Not passed yet"}
                        </p>
                        <p class={styles.attempts} data-attempts>
                            Attempts today: {attempts()}
                        </p>
                        <Show when={app.pi() === undefined}>
                            <p>Loading pi...</p>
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
                    </div>
                </Page>
            </Match>
        </Switch>
    );
}
