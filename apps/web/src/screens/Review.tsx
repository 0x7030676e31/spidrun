import {
    chunkRange,
    errorWeights,
    LAST_CHUNK,
    type LevelGain,
    levelGain,
    pickReviewChunks,
    practiceRunConfig,
    type RunRecord,
    xpOfRun,
} from "@spidrun/core";
import { createEffect, createSignal, For, type JSX, Match, Show, Switch } from "solid-js";

import Icon from "../components/Icon/Icon";
import LoadStatus from "../components/LoadStatus/LoadStatus";
import Page, { TRAIN } from "../components/Page/Page";
import XpGain from "../components/XpGain/XpGain";
import { createProfileFeedback, type Feedback } from "../lib/feedback";
import { swapView } from "../lib/transitions";
import { useAppState } from "../state/AppState";
import { type Clock, systemClock } from "../state/runController";
import PracticeRun, { profileSession, type Session } from "./PracticeRun";
import styles from "./Review.module.scss";

const REVIEW_COUNT = 3;

interface ReviewProps {
    clock?: Clock;
    feedback?: Feedback;
}

export default function Review(p: ReviewProps): JSX.Element {
    const app = useAppState();
    const clock = p.clock ?? systemClock;
    const feedback = p.feedback ?? createProfileFeedback(app.profile);

    const [queue, setQueue] = createSignal<number[] | null>(null);
    const [index, setIndex] = createSignal(0);
    const [session, setSession] = createSignal<Session | null>(null);
    const [rankGain, setRankGain] = createSignal<LevelGain | null>(null);

    // Picked once, as soon as the runs have loaded, so finishing a chunk doesn't reshuffle the list.
    createEffect(() => {
        if (queue() !== null || !app.loaded()) {
            return;
        }

        const errors = errorWeights(app.runs(), Date.now());
        const reviewable = [...new Set([...app.chunks().keys(), ...errors.keys()])]
            .filter((chunk) => chunk >= 1 && chunk <= LAST_CHUNK)
            .sort((a, b) => a - b);

        setIndex(0);
        setQueue(
            pickReviewChunks({
                candidates: reviewable,
                chunks: app.chunks(),
                errors,
                strategy: "mixed",
                count: REVIEW_COUNT,
            }),
        );
    });

    const next = (): number | undefined => queue()?.[index()];

    const go = (chunk: number): void => {
        const pi = app.pi();

        if (pi === undefined || !app.loaded()) {
            return;
        }

        const profile = app.profile();
        const { from, to } = chunkRange(chunk);

        swapView("forward", () =>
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
            ),
        );
    };

    const onFinished = (record: RunRecord): void => {
        const gain = levelGain(app.xp(), xpOfRun(record));
        app.saveRun(record);
        swapView("fade", () => {
            setSession(null);
            setIndex(index() + 1);
            setRankGain(gain.rankUp ? gain : null);
        });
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
                        onAbandoned={() => swapView("back", () => setSession(null))}
                    />
                )}
            </Match>
            <Match when={rankGain()}>
                {(gain) => (
                    <Page title="Review" back={TRAIN}>
                        <XpGain gain={gain()} start feedback={feedback} />
                        <button
                            type="button"
                            data-variant="primary"
                            onClick={() => swapView("forward", () => setRankGain(null))}
                        >
                            Continue
                        </button>
                    </Page>
                )}
            </Match>
            <Match when={queue()}>
                {(picked) => (
                    <Page title="Review" back={TRAIN}>
                        <div class={styles.setup}>
                            <Show
                                when={picked().length > 0}
                                fallback={
                                    <p>
                                        Practice a chunk in <a href="/chunks">Learn</a> to start reviewing.
                                    </p>
                                }
                            >
                                <ol>
                                    <For each={picked()}>
                                        {(chunk, i) => (
                                            <li
                                                data-done={i() < index() ? "" : undefined}
                                                data-next={i() === index() ? "" : undefined}
                                                aria-current={i() === index() ? "step" : undefined}
                                            >
                                                <span class={styles.mark}>
                                                    <Show when={i() < index()}>
                                                        <Icon name="check" size={16} />
                                                    </Show>
                                                    <Show when={i() === index()}>
                                                        <Icon name="play" size={16} />
                                                    </Show>
                                                </span>
                                                Chunk {chunk}
                                                <Show when={i() < index()}>
                                                    <span class={styles.hidden}>, done</span>
                                                </Show>
                                            </li>
                                        )}
                                    </For>
                                </ol>
                            </Show>
                            <Show
                                when={next()}
                                fallback={
                                    <Show when={picked().length > 0}>
                                        <p>Review finished</p>
                                    </Show>
                                }
                            >
                                {(chunk) => (
                                    <button
                                        type="button"
                                        data-variant="primary"
                                        disabled={app.pi() === undefined}
                                        onClick={() => go(chunk())}
                                    >
                                        Go
                                    </button>
                                )}
                            </Show>
                        </div>
                    </Page>
                )}
            </Match>
            <Match when={true}>
                <Page title="Review" back={TRAIN}>
                    <div class={styles.setup}>
                        <Show when={app.pi() === undefined}>
                            <p>Loading pi...</p>
                        </Show>
                        <LoadStatus />
                    </div>
                </Page>
            </Match>
        </Switch>
    );
}
