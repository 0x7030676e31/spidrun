import { A } from "@solidjs/router";
import {
    CHUNKS_PER_PAGE,
    chunkPercent,
    LAST_CHUNK,
    LAST_PAGE,
    lastUnlockedPage,
    newChunkDoc,
    pageChunks,
    pageDigitRange,
    pageOfChunk,
    unlockDigitsFor,
} from "@spidrun/core";
import { createMemo, createSignal, For, type JSX, Show } from "solid-js";

import Icon from "../components/Icon/Icon";
import Page from "../components/Page/Page";
import { swipeHandlers } from "../lib/swipe";
import { useAppState } from "../state/AppState";
import styles from "./ChunkMap.module.scss";

// Horizontal offsets, in node widths, that make the path wind; the pattern repeats.
const WIND = [0, 0.6, 0.9, 0.6, 0, -0.6, -0.9, -0.6];
const RING_RADIUS = 34;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

type NodeState = "new" | "progress" | "mastered" | "legendary";

const grouped = (n: number): string => n.toLocaleString("en-US");

export default function ChunkMap(): JSX.Element {
    const app = useAppState();

    const frontierPage = () => pageOfChunk(app.frontier() ?? LAST_CHUNK);
    const lastUnlocked = createMemo(() =>
        Math.max(frontierPage(), lastUnlockedPage(app.allTimeBest(), app.profile().frontier)),
    );
    const [chosen, setChosen] = createSignal<number | null>(null);
    const page = (): number => Math.min(chosen() ?? frontierPage(), lastUnlocked());
    const range = () => pageDigitRange(page());

    const nodes = createMemo(() =>
        pageChunks(page()).map((n, i) => {
            const doc = app.chunks().get(n) ?? newChunkDoc();
            const percent = chunkPercent(doc);
            let state: NodeState = "new";

            if (app.legendary().has(n)) {
                state = "legendary";
            } else if (app.completedChunks().has(n)) {
                state = "mastered";
            } else if (percent > 0 || doc.lastPracticedAt !== null) {
                state = "progress";
            }

            return {
                n,
                percent: state === "legendary" || state === "mastered" ? 100 : percent,
                state,
                frontier: n === app.frontier(),
                offset: WIND[i % WIND.length] ?? 0,
            };
        }),
    );

    const mastered = () =>
        nodes().filter((node) => node.state === "mastered" || node.state === "legendary").length;

    const canNext = (): boolean => page() < Math.min(lastUnlocked(), LAST_PAGE);
    const swipe = swipeHandlers({
        onNext: () => canNext() && setChosen(page() + 1),
        onPrevious: () => page() > 1 && setChosen(page() - 1),
    });

    return (
        <Page title="Learn" tab>
            <div class={styles.swipe} {...swipe}>
                <div class={styles.pager}>
                    <button
                        type="button"
                        class={styles.arrow}
                        aria-label="Previous page"
                        disabled={page() <= 1}
                        onClick={() => setChosen(page() - 1)}
                    >
                        <Icon name="back" size={22} />
                    </button>
                    <div class={styles.pageTitle}>
                        <h2>
                            Digits {grouped(range().from)}–{grouped(range().to)}
                        </h2>
                        <p>
                            {mastered()} of {CHUNKS_PER_PAGE} mastered
                        </p>
                    </div>
                    <Show when={page() < LAST_PAGE} fallback={<span class={styles.arrow} />}>
                        <button
                            type="button"
                            class={styles.arrow}
                            aria-label="Next page"
                            disabled={page() >= lastUnlocked()}
                            onClick={() => setChosen(page() + 1)}
                        >
                            <Icon name={page() >= lastUnlocked() ? "lock" : "forward"} size={22} />
                        </button>
                    </Show>
                </div>
                <Show when={page() >= lastUnlocked() && page() < LAST_PAGE}>
                    <p class={styles.locked}>
                        Complete the earlier chunks or reach {grouped(unlockDigitsFor(lastUnlocked()))} digits
                        in Ranked to unlock the next page.
                    </p>
                </Show>
                <ol class={styles.path}>
                    <For each={nodes()}>
                        {(node) => (
                            <li style={{ "--offset": node.offset }}>
                                <A
                                    class={styles.node}
                                    href={`/chunks/${node.n}`}
                                    aria-label={`Chunk ${node.n}, ${node.state === "legendary" ? "Legendary" : node.state === "mastered" ? "complete" : `${node.percent}%`}${node.frontier ? ", Current chunk" : ""}`}
                                    data-chunk={node.n}
                                    data-state={node.state}
                                    data-frontier={node.frontier ? "" : undefined}
                                >
                                    <svg class={styles.ring} viewBox="0 0 80 80" aria-hidden="true">
                                        <circle class={styles.track} cx="40" cy="40" r={RING_RADIUS} />
                                        <circle
                                            class={styles.arc}
                                            cx="40"
                                            cy="40"
                                            r={RING_RADIUS}
                                            data-percent={node.percent}
                                            stroke-dasharray={`${(node.percent / 100) * RING_LENGTH} ${RING_LENGTH}`}
                                        />
                                    </svg>
                                    <span class={styles.number}>{node.n}</span>
                                    <Show when={node.state === "legendary"}>
                                        <span class={styles.trophy} data-legendary-trophy>
                                            <Icon name="trophy" size={16} />
                                        </span>
                                    </Show>
                                </A>
                            </li>
                        )}
                    </For>
                </ol>
            </div>
        </Page>
    );
}
