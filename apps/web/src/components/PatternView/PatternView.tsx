import { type Grid, patternPath } from "@spidrun/core";
import { createMemo, For, type JSX, Show } from "solid-js";

import styles from "./PatternView.module.scss";

const CELL = 40;
const COLS = 3;
const ROWS = 4;
const POINT_RADIUS = 11;
const KEY_INSET = 3;

interface PatternViewProps {
    digits: string;
    grid: Grid;
}

/** The shape a run of digits draws on the keypad; a ring marks a point on a key that was already used. */
export default function PatternView(p: PatternViewProps): JSX.Element {
    const points = createMemo(() => {
        const seen = new Set<string>();

        return patternPath(p.digits, p.grid).map((cell) => {
            const key = `${cell.row},${cell.col}`;
            const repeat = seen.has(key);
            seen.add(key);

            return { x: cell.col * CELL + CELL / 2, y: cell.row * CELL + CELL / 2, repeat };
        });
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
            <For each={points()}>
                {(pt, i) => (
                    <g>
                        <circle
                            class={styles.point}
                            data-point=""
                            data-repeat={pt.repeat ? "" : undefined}
                            cx={pt.x}
                            cy={pt.y}
                            r={POINT_RADIUS}
                        />
                        <text class={styles.order} x={pt.x} y={pt.y}>
                            {i() + 1}
                        </text>
                    </g>
                )}
            </For>
        </svg>
    );
}
