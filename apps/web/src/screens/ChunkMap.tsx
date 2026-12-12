import { A } from "@solidjs/router";
import { chunkPercent, newChunkDoc } from "@spidrun/core";
import { createMemo, For, type JSX } from "solid-js";

import Page from "../components/Page/Page";
import { useAppState } from "../state/AppState";
import styles from "./ChunkMap.module.scss";

// Horizontal offsets, in node widths, that make the path wind; the pattern repeats.
const WIND = [0, 0.6, 0.9, 0.6, 0, -0.6, -0.9, -0.6];
const RING_RADIUS = 34;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

export default function ChunkMap(): JSX.Element {
    const app = useAppState();

    const nodes = createMemo(() => {
        const withProgress = [...app.chunks()].filter(
            ([, doc]) => chunkPercent(doc) > 0 || doc.lastPracticedAt !== null,
        );
        const last = Math.max(app.profile().frontier, ...withProgress.map(([n]) => n)) + 1;

        return Array.from({ length: last }, (_, i) => {
            const n = i + 1;
            const percent = chunkPercent(app.chunks().get(n) ?? newChunkDoc());

            return {
                n,
                percent,
                mastered: percent === 100,
                frontier: n === app.profile().frontier,
                offset: WIND[i % WIND.length] ?? 0,
            };
        });
    });

    return (
        <Page title="Learn" tab>
            <ol class={styles.path}>
                <For each={nodes()}>
                    {(node) => (
                        <li style={{ "--offset": node.offset }}>
                            <A
                                class={styles.node}
                                href={`/chunks/${node.n}`}
                                aria-label={`Chunk ${node.n}, ${node.percent}%`}
                                data-chunk={node.n}
                                data-mastered={node.mastered ? "" : undefined}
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
                            </A>
                        </li>
                    )}
                </For>
            </ol>
        </Page>
    );
}
