import { type Grid, patternPath } from "@spidrun/core";
import { createMemo, For, type JSX, Show } from "solid-js";

import styles from "./PatternView.module.scss";

const CELL = 40;
const COLS = 3;
const ROWS = 4;
const POINT_RADIUS = 11;
const KEY_INSET = 3;
const MARKER_WIDTH = 34;

function orderLines(orders: readonly number[]): string[] {
    const first = orders[0];
    const last = orders.at(-1);

    if (first === undefined || last === undefined) {
        return [];
    }

    if (orders.length > 2 && last - first === orders.length - 1) {
        return [`${first}–${last}`];
    }

    if (orders.length > 4) {
        return [`${first}…${last}`];
    }

    const label = orders.join(",");

    return label.length <= 5 ? [label] : [`${orders.slice(0, 2).join(",")},`, orders.slice(2).join(",")];
}

interface PatternViewProps {
    digits: string;
    grid: Grid;
}

/**
 * The shape a run of digits draws on the keypad. A dashed marker marks a repeated key.
 * Long lists of visits are abbreviated so they stay inside their keypad cell.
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

        return [...byKey.values()].map((key) => ({ ...key, lines: orderLines(key.orders) }));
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
                    const repeat = key.orders.length > 1;

                    return (
                        <g>
                            <Show
                                when={repeat}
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
                                    x={key.x - MARKER_WIDTH / 2}
                                    y={key.y - POINT_RADIUS}
                                    width={MARKER_WIDTH}
                                    height={2 * POINT_RADIUS}
                                    rx={POINT_RADIUS}
                                />
                            </Show>
                            <text class={styles.order} data-repeat={repeat ? "" : undefined}>
                                <For each={key.lines}>
                                    {(line, index) => (
                                        <tspan
                                            x={key.x}
                                            y={key.y + (index() - (key.lines.length - 1) / 2) * 9}
                                        >
                                            {line}
                                        </tspan>
                                    )}
                                </For>
                            </text>
                        </g>
                    );
                }}
            </For>
        </svg>
    );
}
