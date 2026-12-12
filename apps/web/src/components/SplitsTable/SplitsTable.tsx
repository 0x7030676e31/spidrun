import type { SplitRow } from "@spidrun/core";
import { For, type JSX, Show } from "solid-js";

import { formatClock, formatDelta } from "../../lib/format";
import styles from "./SplitsTable.module.scss";

export default function SplitsTable(p: { rows: SplitRow[] }): JSX.Element {
    const direction = (row: SplitRow): "ahead" | "behind" | undefined => {
        if (row.deltaVsPbMs === null || row.deltaVsPbMs === 0) {
            return undefined;
        }

        return row.deltaVsPbMs < 0 ? "ahead" : "behind";
    };

    return (
        <table class={styles.table}>
            <thead>
                <tr>
                    <th scope="col">Split</th>
                    <th scope="col">Time</th>
                    <th scope="col">Segment</th>
                    <th scope="col">vs PB</th>
                </tr>
            </thead>
            <tbody>
                <For each={p.rows}>
                    {(row) => (
                        <tr data-delta={direction(row)} data-gold={row.gold ? "" : undefined}>
                            <td>{row.index + 1}</td>
                            <td>{formatClock(row.elapsedMs)}</td>
                            <td>{formatClock(row.segmentMs)}</td>
                            <td>
                                <Show when={row.deltaVsPbMs}>{(delta) => formatDelta(delta())}</Show>
                            </td>
                        </tr>
                    )}
                </For>
            </tbody>
        </table>
    );
}
