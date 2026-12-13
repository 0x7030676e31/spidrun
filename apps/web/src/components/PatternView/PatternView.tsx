import { type Grid, patternPath } from "@spidrun/core";
import { createMemo, For, type JSX, Show } from "solid-js";

import styles from "./PatternView.module.scss";

const CELL = 40;
const COLS = 3;
const ROWS = 4;
const POINT_RADIUS = 11;
const KEY_INSET = 3;
/** Width per character of a key's label, and the pill's padding, for keys holding several numbers. */
const LABEL_CHAR = 6.5;
const PILL_PAD = 8;

interface PatternViewProps {
    digits: string;
    grid: Grid;
}

/**
 * The shape a run of digits draws on the keypad. Each key gets one marker carrying every number typed on it, so
 * a repeated key never hides an earlier number; a dashed ring marks a key used more than once.
 */
export default function PatternView(p: PatternViewProps): JSX.Element {
    const points = createMemo(() =>
        patternPath(p.digits, p.grid).map((cell) => ({
            x: cell.col * CELL + CELL / 2,
            y: cell.row * CELL + CELL / 2,
        })),
    );

    /** One per key, in order of first visit. */
    const keys = createMemo(() => {
        const byKey = new Map<string, { x: number; y: number; orders: number[] }>();

        points().forEach((pt, i) => {
            const id = `${pt.x},${pt.y}`;
            const found = byKey.get(id);

            if (found === undefined) {
                byKey.set(id, { ...pt, orders: [i + 1] });
            } else {
                found.orders.push(i + 1);
            }
        });

        return [...byKey.values()].map((key) => ({ ...key, label: key.orders.join(",") }));
    });

    return (
        <svg
            class={styles.pattern}
            viewBox={`0 0 ${COLS * CELL} ${ROWS * CELL}`}
            role="img"
            aria-label={`Pattern of ${p.digits}`}
        >
            <For each={p.grid}>
                {(row, r) => (
                    <For each={row}>
                        {(digit, c) => (
                            <Show when={digit !== null}>
                                <rect
                                    class={styles.key}
                                    x={c() * CELL + KEY_INSET}
                                    y={r() * CELL + KEY_INSET}
                                    width={CELL - 2 * KEY_INSET}
                                    height={CELL - 2 * KEY_INSET}
                                    rx={KEY_INSET}
                                />
                            </Show>
                        )}
                    </For>
                )}
            </For>
            <polyline
                class={styles.path}
                points={points()
                    .map((pt) => `${pt.x},${pt.y}`)
                    .join(" ")}
            />
            <For each={keys()}>
                {(key) => {
                    const width = Math.max(2 * POINT_RADIUS, key.label.length * LABEL_CHAR + PILL_PAD);

                    return (
                        <g>
                            <Show
                                when={key.orders.length > 1}
                                fallback={
                                    <circle
                                        class={styles.point}
                                        data-point=""
                                        cx={key.x}
                                        cy={key.y}
                                        r={POINT_RADIUS}
                                    />
                                }
                            >
                                <rect
                                    class={styles.point}
                                    data-point=""
                                    data-repeat=""
                                    x={key.x - width / 2}
                                    y={key.y - POINT_RADIUS}
                                    width={width}
                                    height={2 * POINT_RADIUS}
                                    rx={POINT_RADIUS}
                                />
                            </Show>
                            <text class={styles.order} x={key.x} y={key.y}>
                                {key.label}
                            </text>
                        </g>
                    );
                }}
            </For>
        </svg>
    );
}
