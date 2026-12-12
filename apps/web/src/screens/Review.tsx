import {
    chunkRange,
    errorWeights,
    pickReviewChunks,
    practiceRunConfig,
    type ReviewStrategy,
    type RunRecord,
} from "@spidrun/core";
import { createSignal, For, type JSX, Match, Show, Switch } from "solid-js";

import LoadStatus from "../components/LoadStatus/LoadStatus";
import Page, { TRAIN } from "../components/Page/Page";
import { createWebFeedback, type Feedback } from "../lib/feedback";
import { useAppState } from "../state/AppState";
import { type Clock, systemClock } from "../state/runController";
import PracticeRun, { profileSession, type Session } from "./PracticeRun";
import styles from "./Review.module.scss";

const MIN_COUNT = 1;
const MAX_COUNT = 10;
const DEFAULT_COUNT = 3;

interface ReviewProps {
    clock?: Clock;
    feedback?: Feedback;
}

export default function Review(p: ReviewProps): JSX.Element {
    const app = useAppState();
    const clock = p.clock ?? systemClock;
    const feedback =
        p.feedback ??
        createWebFeedback({ sound: () => app.profile().sound, haptics: () => app.profile().haptics });

    const [strategy, setStrategy] = createSignal<ReviewStrategy>("mixed");
    const [count, setCount] = createSignal(String(DEFAULT_COUNT));
    const [queue, setQueue] = createSignal<number[] | null>(null);
    const [index, setIndex] = createSignal(0);
    const [session, setSession] = createSignal<Session | null>(null);

    const countValue = (): number =>
        Math.min(MAX_COUNT, Math.max(MIN_COUNT, Math.floor(Number(count())) || MIN_COUNT));

    const start = (): void => {
        if (!app.loaded()) {
            return;
        }

        const frontier = app.profile().frontier;
        const candidates = frontier <= 1 ? [1] : Array.from({ length: frontier - 1 }, (_, i) => i + 1);

        setIndex(0);
        setQueue(
            pickReviewChunks({
                candidates,
                chunks: app.chunks(),
                errors: errorWeights(app.runs(), Date.now()),
                strategy: strategy(),
                count: countValue(),
            }),
        );
    };

    const next = (): number | undefined => queue()?.[index()];

    const go = (chunk: number): void => {
        const pi = app.pi();

        if (pi === undefined || !app.loaded()) {
            return;
        }

        const profile = app.profile();
        const { from, to } = chunkRange(chunk);

        setSession(
            profileSession(
                pi,
                profile,
                practiceRunConfig({
                    mode: "review",
                    inputStyle: profile.inputStyle,
                    startDigit: from,
                    endDigit: to,
                    chunkTarget: chunk,
                }),
            ),
        );
    };

    const onFinished = (record: RunRecord): void => {
        app.saveRun(record);
        setSession(null);
        setIndex(index() + 1);
    };

    return (
        <Switch>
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
            <Match when={queue()}>
                {(picked) => (
                    <Page title="Review" back={TRAIN}>
                        <div class={styles.setup}>
                            <Show when={picked().length > 0} fallback={<p>Nothing to review yet</p>}>
                                <ol>
                                    <For each={picked()}>{(chunk) => <li>Chunk {chunk}</li>}</For>
                                </ol>
                            </Show>
                            <Show when={next()} fallback={<p>Review finished</p>}>
                                {(chunk) => (
                                    <button type="button" data-variant="primary" onClick={() => go(chunk())}>
                                        Go
                                    </button>
                                )}
                            </Show>
                            <button type="button" onClick={() => setQueue(null)}>
                                Back
                            </button>
                        </div>
                    </Page>
                )}
            </Match>
            <Match when={true}>
                <Page title="Review" back={TRAIN}>
                    <form
                        class={styles.setup}
                        onSubmit={(event) => {
                            event.preventDefault();
                            start();
                        }}
                    >
                        <label>
                            Strategy
                            <select
                                name="strategy"
                                value={strategy()}
                                onChange={(event) => setStrategy(event.currentTarget.value as ReviewStrategy)}
                            >
                                <option value="stale">Longest ago</option>
                                <option value="errors">Most mistakes</option>
                                <option value="mixed">Mixed</option>
                            </select>
                        </label>
                        <label>
                            Chunks ({MIN_COUNT} to {MAX_COUNT})
                            <input
                                type="number"
                                name="count"
                                min={MIN_COUNT}
                                max={MAX_COUNT}
                                value={count()}
                                onInput={(event) => setCount(event.currentTarget.value)}
                            />
                        </label>
                        <Show when={app.pi() === undefined}>
                            <p>Loading pi...</p>
                        </Show>
                        <LoadStatus />
                        <button type="submit" disabled={app.pi() === undefined || !app.loaded()}>
                            Start
                        </button>
                    </form>
                </Page>
            </Match>
        </Switch>
    );
}
