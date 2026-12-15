import type { StatsPoint } from "@spidrun/core";
import { createEffect, createMemo, createSignal, For, type JSX, Show } from "solid-js";

import { formatDay } from "../../lib/format";
import styles from "./HistoryChart.module.scss";

interface HistoryChartProps {
    points: StatsPoint[];
    kind: "bars" | "line";
    format(value: number): string;
    /** Shown in the readout while no point is picked. */
    summary: { value: string; caption: string };
    /** Read out for a point without a value. */
    empty: string;
    /** Sits at the end of the header, beside the readout. */
    aside?: JSX.Element;
}

// The plot is drawn in a box this tall, one column per point.
const HEIGHT = 100;
const COLUMN = 10;
const BAR_GAP = 2;
// Lines at half and full height, so their labels are round numbers.
const GRID_LINES = 2;
// A stretch of a line this short or shorter reads as a dash, so its points get dots.
const SHORT_STRETCH = 3;
// Dates under the plot: this many, evenly spaced, the first and last at the plot's ends.
const DATE_TICKS = 4;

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
    // One tab stop for the whole chart; arrow keys move between points.
    const [focusIndex, setFocusIndex] = createSignal<number | null>(null);
    const tabStop = (): number => focusIndex() ?? p.points.length - 1;
    let svg: SVGSVGElement | undefined;

    const moveTo = (index: number): void => {
        const next = Math.max(0, Math.min(p.points.length - 1, index));
        setFocusIndex(next);
        setPicked(next);
        svg?.querySelectorAll<SVGGElement>("[data-history-point]")[next]?.focus();
    };

    const onKeyDown = (event: KeyboardEvent, index: number): void => {
        const step: Record<string, number> = {
            ArrowLeft: index - 1,
            ArrowRight: index + 1,
            Home: 0,
            End: p.points.length - 1,
        };
        const next = step[event.key];

        if (next !== undefined) {
            event.preventDefault();
            moveTo(next);
        }
    };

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

    const readout = (): { value: string; caption: string } => {
        const index = picked();
        const point = index === null ? undefined : p.points[index];

        if (point === undefined) {
            return p.summary;
        }

        const mode = point.mode === null ? "" : point.mode === "noMercy" ? " · No mercy" : " · Ranked";

        return point.value === null
            ? { value: "–", caption: `${pointLabel(point)} · ${p.empty}` }
            : { value: p.format(point.value), caption: `${pointLabel(point)}${mode}` };
    };

    // A short stretch of a line can't show its days, so its points get dots.
    const dots = createMemo(() => {
        if (p.kind !== "line") {
            return [];
        }

        const stretch = p.points.map(() => 0);
        let from = 0;

        p.points.forEach((point, index) => {
            if (point.value === null) {
                from = index + 1;
                return;
            }

            for (let i = from; i <= index; i++) {
                stretch[i] = index - from + 1;
            }
        });

        return p.points.flatMap((point, index) =>
            point.value !== null && (stretch[index] ?? 0) <= SHORT_STRETCH
                ? [{ index, value: point.value }]
                : [],
        );
    });

    const pickedValue = (): { index: number; value: number } | null => {
        const index = picked();
        const value = index === null ? null : (p.points[index]?.value ?? null);

        return index === null || value === null ? null : { index, value };
    };

    // The marker keeps its last place while hidden, so it glides from there to the next pick.
    const [lastPicked, setLastPicked] = createSignal<{ index: number; value: number } | null>(null);
    createEffect(() => {
        const at = pickedValue();

        if (at) {
            setLastPicked(at);
        }
    });

    const markerPlace = (): JSX.CSSProperties => {
        const at = lastPicked();

        return at === null
            ? {}
            : { "--x": (100 * x(at.index)) / width(), "--y": (100 * y(at.value)) / HEIGHT };
    };

    const ticks = createMemo(() => {
        const last = p.points.length - 1;
        const indexes = Array.from({ length: DATE_TICKS }, (_, i) =>
            Math.round((last * i) / (DATE_TICKS - 1)),
        );

        return [...new Set(indexes)].flatMap((index) => {
            const point = p.points[index];

            return point === undefined ? [] : [{ index, day: point.start }];
        });
    });

    // The ends sit flush with the plot's edges; the rest centre under their point.
    const tickPlace = (index: number): JSX.CSSProperties => {
        if (index === 0) {
            return { left: "0" };
        }

        if (index === p.points.length - 1) {
            return { right: "0" };
        }

        return { left: `${(100 * x(index)) / width()}%`, transform: "translateX(-50%)" };
    };

    return (
        <div class={styles.chart}>
            <div class={styles.header} data-history-header>
                <div class={styles.readout} data-history-readout aria-live="polite">
                    <span class={styles.value} data-readout-value>
                        {readout().value}
                    </span>
                    <span class={styles.caption} data-readout-caption>
                        {readout().caption}
                    </span>
                </div>
                <Show when={p.aside}>
                    <div class={styles.aside}>{p.aside}</div>
                </Show>
            </div>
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
                <div class={styles.area}>
                    {/* biome-ignore lint/a11y/useSemanticElements: an <svg> can't be a <fieldset>; the group role keeps its points readable */}
                    <svg
                        ref={svg}
                        class={styles.svg}
                        viewBox={`0 0 ${width()} ${HEIGHT}`}
                        preserveAspectRatio="none"
                        role="group"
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
                        <Show when={p.kind === "line" ? segments() : null} keyed>
                            {(lines) => (
                                <g class={styles.lines}>
                                    <For each={lines}>
                                        {(line) => (
                                            <polyline class={styles.line} data-history-line points={line} />
                                        )}
                                    </For>
                                </g>
                            )}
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
                                    tabindex={index() === tabStop() ? 0 : -1}
                                    aria-label={`${pointLabel(point)}: ${point.value === null ? p.empty : p.format(point.value)}`}
                                    onPointerEnter={(event) => {
                                        if (event.pointerType === "mouse") setPicked(index());
                                    }}
                                    onPointerLeave={(event) => {
                                        if (event.pointerType === "mouse") setPicked(null);
                                    }}
                                    onClick={() => setPicked(index())}
                                    onFocus={() => {
                                        setFocusIndex(index());
                                        setPicked(index());
                                    }}
                                    onKeyDown={(event) => onKeyDown(event, index())}
                                    onBlur={(event) => {
                                        if (!svg?.contains(event.relatedTarget as Node | null))
                                            setPicked(null);
                                    }}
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
                                            style={{ "--i": index() }}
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
                    <Show when={p.kind === "line"}>
                        <span
                            class={styles.guide}
                            data-history-guide={pickedValue() ? "" : undefined}
                            data-shown={pickedValue() ? "" : undefined}
                            style={markerPlace()}
                        />
                        <span
                            class={styles.marker}
                            data-shown={pickedValue() ? "" : undefined}
                            style={markerPlace()}
                        />
                    </Show>
                    <For each={dots()}>
                        {(dot) => (
                            <span
                                class={styles.dot}
                                data-history-dot
                                style={{
                                    left: `${(100 * x(dot.index)) / width()}%`,
                                    top: `${(100 * y(dot.value)) / HEIGHT}%`,
                                }}
                            />
                        )}
                    </For>
                </div>
            </div>
            <div class={styles.dates} data-history-dates aria-hidden="true">
                <For each={ticks()}>
                    {(tick) => <span style={tickPlace(tick.index)}>{formatDay(tick.day)}</span>}
                </For>
            </div>
        </div>
    );
}
