import { A } from "@solidjs/router";
import { chunkPercent, newChunkDoc } from "@spidrun/core";
import { createMemo, For, type JSX } from "solid-js";

import Page from "../components/Page/Page";
import { useAppState } from "../state/AppState";
import styles from "./ChunkMap.module.scss";

export default function ChunkMap(): JSX.Element {
    const app = useAppState();

    const tiles = createMemo(() => {
        const withProgress = [...app.chunks()].filter(
            ([, doc]) => chunkPercent(doc) > 0 || doc.lastPracticedAt !== null,
        );
        const last = Math.max(app.profile().frontier, ...withProgress.map(([n]) => n)) + 1;

        return Array.from({ length: last }, (_, i) => {
            const n = i + 1;
            const percent = chunkPercent(app.chunks().get(n) ?? newChunkDoc());

            return { n, percent, mastered: percent === 100, frontier: n === app.profile().frontier };
        });
    });

    return (
        <Page title="Learn" tab>
            <ul class={styles.tiles}>
                <For each={tiles()}>
                    {(tile) => (
                        <li
                            class={styles.tile}
                            data-chunk={tile.n}
                            data-mastered={tile.mastered ? "" : undefined}
                            data-frontier={tile.frontier ? "" : undefined}
                        >
                            <A class={styles.name} href={`/chunks/${tile.n}`}>
                                Chunk {tile.n}
                            </A>
                            <progress
                                max={100}
                                value={tile.percent}
                                aria-label={`Chunk ${tile.n} progress`}
                            />
                            <span class={styles.percent}>{tile.percent}%</span>
                            <button
                                type="button"
                                class={styles.frontier}
                                onClick={() => app.updateProfile({ frontier: tile.n })}
                            >
                                Set as frontier
                            </button>
                        </li>
                    )}
                </For>
            </ul>
        </Page>
    );
}
