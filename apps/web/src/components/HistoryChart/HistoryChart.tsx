import type { StatsPoint } from "@spidrun/core";
import { createMemo, createSignal, For, type JSX, Show } from "solid-js";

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

    // A line can't show a day with no neighbours, and the picked day needs a mark, so both get a dot.
    const dots = createMemo(() =>
        p.kind === "line"
            ? p.points.flatMap((point, index) => {
                  const lone = p.points[index - 1]?.value == null && p.points[index + 1]?.value == null;

                  return point.value !== null && (lone || picked() === index)
                      ? [{ index, value: point.value }]
                      : [];
              })
            : [],
    );

    return (
        <div class={styles.chart}>
            <div class={styles.readout} data-history-readout aria-live="polite">
                <span class={styles.value} data-readout-value>
                    {readout().value}
                </span>
                <span class={styles.caption} data-readout-caption>
                    {readout().caption}
                </span>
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
                                    tabindex={index() === tabStop() ? 0 : -1}
                                    aria-label={`${pointLabel(point)}: ${point.value === null ? p.empty : p.format(point.value)}`}
                                    onPointerEnter={() => setPicked(index())}
                                    onPointerLeave={() => setPicked(null)}
                                    onClick={() => setPicked(index())}
                                    onFocus={() => {
                                        setFocusIndex(index());
                                        setPicked(index());
                                    }}
                                    onKeyDown={(event) => onKeyDown(event, index())}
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
            <div class={styles.dates} aria-hidden="true">
                <span>{p.points[0] ? formatDay(p.points[0].start) : ""}</span>
                <span>{p.points.at(-1) ? formatDay(p.points.at(-1)?.start ?? "") : ""}</span>
            </div>
        </div>
    );
}
