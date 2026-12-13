import type { StatsPoint } from "@spidrun/core";
import { createMemo, createSignal, For, type JSX, Show } from "solid-js";

import { formatDay } from "../../lib/format";
import styles from "./HistoryChart.module.scss";

interface HistoryChartProps {
    points: StatsPoint[];
    kind: "bars" | "line";
    format(value: number): string;
    /** Shown in the readout while no point is picked. */
    summary: string;
}

// The plot is drawn in a box this tall, one column per point.
const HEIGHT = 100;
const COLUMN = 10;
const BAR_GAP = 2;
// Lines at half and full height, so their labels are round numbers.
const GRID_LINES = 2;

/** A round top for the axis: 1, 2 or 5 times a power of ten, at least the largest value. */
function niceMax(max: number): number {
    if (max <= 0) {
        return 1;
    }

    const power = 10 ** Math.floor(Math.log10(max));

    return ([1, 2, 5, 10].map((step) => step * power).find((top) => top >= max) ?? 10 * power) as number;
}

function pointLabel(point: StatsPoint): string {
    return point.start === point.end
        ? formatDay(point.start)
        : `${formatDay(point.start)} – ${formatDay(point.end)}`;
}

/** Bars or a line over days or weeks, with a readout for the picked point. */
export default function HistoryChart(p: HistoryChartProps): JSX.Element {
    const [picked, setPicked] = createSignal<number | null>(null);

    const top = createMemo(() => niceMax(Math.max(0, ...p.points.map((point) => point.value ?? 0))));
    const width = (): number => p.points.length * COLUMN;
    const y = (value: number): number => HEIGHT - (HEIGHT * value) / top();
    const x = (index: number): number => index * COLUMN + COLUMN / 2;

    // Each run of neighbouring points with values is its own line; gaps stay gaps.
    const segments = createMemo(() => {
        const lines: string[] = [];
        let current: string[] = [];

        p.points.forEach((point, index) => {
            if (point.value === null) {
                if (current.length > 0) {
                    lines.push(current.join(" "));
                }

                current = [];
                return;
            }

            current.push(`${x(index)},${y(point.value)}`);
        });

        if (current.length > 0) {
            lines.push(current.join(" "));
        }

        return lines;
    });

    const readout = (): string => {
        const index = picked();
        const point = index === null ? undefined : p.points[index];

        if (point === undefined) {
            return p.summary;
        }

        const value = point.value === null ? "No runs" : p.format(point.value);
        const mode = point.mode === "noMercy" ? " · No mercy" : "";

        return `${pointLabel(point)} · ${value}${mode}`;
    };

    return (
        <div class={styles.chart}>
            <p class={styles.readout} data-history-readout aria-live="polite">
                {readout()}
            </p>
            <div class={styles.plot}>
                <div class={styles.axis} aria-hidden="true">
                    <For each={Array.from({ length: GRID_LINES }, (_, i) => GRID_LINES - i)}>
                        {(step) => (
                            <span style={{ top: `${100 - (100 * step) / GRID_LINES}%` }}>
                                {p.format((top() * step) / GRID_LINES)}
                            </span>
                        )}
                    </For>
                </div>
                <svg
                    class={styles.svg}
                    viewBox={`0 0 ${width()} ${HEIGHT}`}
                    preserveAspectRatio="none"
                    role="img"
                    aria-label="History chart"
                >
                    <For each={Array.from({ length: GRID_LINES }, (_, i) => i + 1)}>
                        {(step) => (
                            <line
                                class={styles.grid}
                                x1="0"
                                x2={width()}
                                y1={HEIGHT - (HEIGHT * step) / GRID_LINES}
                                y2={HEIGHT - (HEIGHT * step) / GRID_LINES}
                            />
                        )}
                    </For>
                    <Show when={p.kind === "line"}>
                        <For each={segments()}>
                            {(line) => <polyline class={styles.line} data-history-line points={line} />}
                        </For>
                    </Show>
                    <For each={p.points}>
                        {(point, index) => (
                            // biome-ignore lint/a11y/useSemanticElements: an SVG point can't be a <button>, so the group takes the role
                            <g
                                class={styles.point}
                                data-history-point
                                data-start={point.start}
                                data-value={point.value ?? ""}
                                data-picked={picked() === index() ? "" : undefined}
                                data-newest={index() === p.points.length - 1 ? "" : undefined}
                                role="button"
                                tabindex="0"
                                aria-label={`${pointLabel(point)}: ${point.value === null ? "no runs" : p.format(point.value)}`}
                                onPointerEnter={() => setPicked(index())}
                                onPointerLeave={() => setPicked(null)}
                                onClick={() => setPicked(index())}
                                onFocus={() => setPicked(index())}
                                onBlur={() => setPicked(null)}
                            >
                                <rect
                                    class={styles.hit}
                                    x={index() * COLUMN}
                                    y="0"
                                    width={COLUMN}
                                    height={HEIGHT}
                                />
                                <Show when={p.kind === "bars" && point.value !== null}>
                                    <rect
                                        class={styles.bar}
                                        x={index() * COLUMN + BAR_GAP / 2}
                                        y={y(point.value ?? 0)}
                                        width={COLUMN - BAR_GAP}
                                        height={HEIGHT - y(point.value ?? 0)}
                                    />
                                </Show>
                            </g>
                        )}
                    </For>
                </svg>
            </div>
            <div class={styles.dates} aria-hidden="true">
                <span>{p.points[0] ? formatDay(p.points[0].start) : ""}</span>
                <span>{p.points.at(-1) ? formatDay(p.points.at(-1)?.start ?? "") : ""}</span>
            </div>
        </div>
    );
}
