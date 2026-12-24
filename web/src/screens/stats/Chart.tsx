import {
    type ChartPoint,
    chartOf,
    compare,
    type DayKey,
    type DayLog,
    METRICS,
    type Metric,
    RANGES,
    type Range,
} from "@spidrun/core";
import { createEffect, createMemo, createSignal, Index, on, onCleanup, onMount, Show } from "solid-js";

import { shortDate, weekdayName } from "../../lib/calendar";
import { CloseIcon } from "../../ui/icons";
import { onKey } from "../../ui/onKey";
import { Segments } from "../../ui/Segments";
import styles from "./Chart.module.scss";
import { heightOf, marksOf, scaleOf } from "./scale";
import { amountOf, caption, METRIC_NAMES, nothingIn, RANGE_NAMES, RANGE_SHORT, unitOf } from "./words";

/** A tap this close to the one that is picked lets it go, in px. */
const NEAR = 14;

/** What was looked at last, for as long as the app is open. */
const [metric, setMetric] = createSignal<Metric>("distance");
const [range, setRange] = createSignal<Range>(30);

/** What to look at next time, such as what a widget showed. Anything it doesn't know changes nothing. */
export function lookAt(which: string | undefined, days: string | undefined): void {
    const [found, far] = [METRICS.find((one) => one === which), RANGES.find((one) => String(one) === days)];

    if (found && far) {
        setMetric(found);
        setRange(far);
    }
}

const isLine = (which: Metric): boolean => which === "pace" || which === "accuracy";

interface ChartProps {
    log: DayLog;
    today: DayKey;
    onOpenDay: (day: DayKey) => void;
}

/** A bar for each day or week for amounts, a line for rates. Slide along it to read one. */
export function Chart(props: ChartProps) {
    let section!: HTMLElement;
    let plot!: HTMLDivElement;
    let area!: HTMLDivElement;
    const [picked, setPicked] = createSignal<number | null>(null);
    const points = createMemo(() => chartOf(props.log, metric(), range(), props.today));
    const scale = createMemo(() =>
        scaleOf(
            metric(),
            points().flatMap(({ value }) => value ?? []),
        ),
    );
    const whole = createMemo(() => compare(props.log, metric(), range(), props.today));
    const point = (): ChartPoint | null => points()[picked() ?? -1] ?? null;
    const isWeek = () => range() > 30;

    const whenOf = ({ from, to }: ChartPoint): string =>
        from !== to
            ? `${shortDate(from)} to ${shortDate(to)}`
            : to === props.today
              ? "Today"
              : `${weekdayName(to)} ${shortDate(to)}`;
    const said = (value: number | null): string =>
        value === null
            ? nothingIn(metric())
            : `${amountOf(metric(), value)} ${unitOf(metric(), value)}`.trim();
    const words = () => caption(metric(), range(), whole());
    const shown = () => {
        const at = point();

        return at ? at.value : whole().now;
    };

    const under = (event: PointerEvent | MouseEvent): number => {
        const box = area.getBoundingClientRect();
        const at = Math.floor(((event.clientX - box.left) / box.width) * points().length);

        return Math.max(0, Math.min(points().length - 1, at));
    };

    /** The one that was picked when the finger went down, while it hasn't moved off it. */
    let held: number | null = null;

    const press = (event: PointerEvent): void => {
        held = picked();
        setPicked(under(event));
    };

    const slide = (event: PointerEvent): void => {
        const at = under(event);

        if ((event.pointerType === "mouse" || event.buttons > 0) && at !== picked()) {
            setPicked(at);
            held = null;
        }
    };

    const tap = (event: MouseEvent): void => {
        if (held !== null && (Math.abs(held - under(event)) * area.clientWidth) / points().length < NEAR) {
            setPicked(null);
        }
    };

    const step = (event: KeyboardEvent): void => {
        const last = points().length - 1;
        const from = picked() ?? last + 1;
        const to = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last }[event.key];

        if (to !== undefined) {
            event.preventDefault();
            setPicked(Math.max(0, Math.min(last, to)));
        }
    };

    onKey((event) => {
        if (event.key === "Escape" && !event.defaultPrevented && picked() !== null) {
            event.preventDefault();
            setPicked(null);
        }
    });

    onMount(() => {
        const away = (event: PointerEvent): void => {
            if (
                picked() !== null &&
                !(event.target instanceof Element && event.target.closest("[data-reads]"))
            ) {
                setPicked(null);
            }
        };

        document.addEventListener("pointerdown", away);
        onCleanup(() => document.removeEventListener("pointerdown", away));
    });

    createEffect(on([metric, range], () => setPicked(null), { defer: true }));

    return (
        <section
            ref={section}
            class={styles.chart}
            aria-label="Progress"
            onPointerLeave={(event) => event.pointerType === "mouse" && setPicked(null)}
        >
            <header class={styles.top}>
                <h2>Progress</h2>
                <Segments
                    bare
                    kind="plain"
                    title="How far back"
                    options={RANGES}
                    name={(id) => RANGE_SHORT[id]}
                    says={(id) => RANGE_NAMES[id]}
                    picked={range()}
                    onPick={setRange}
                />
            </header>
            <Segments
                bare
                title="What to show"
                options={METRICS}
                name={(id) => METRIC_NAMES[id]}
                picked={metric()}
                onPick={setMetric}
            />
            <div class={styles.head}>
                <p class={styles.number}>
                    <Show when={shown()} fallback="–">
                        {(value) => (
                            <>
                                {amountOf(metric(), value())} <small>{unitOf(metric(), value())}</small>
                            </>
                        )}
                    </Show>
                </p>
                <Show
                    when={point()}
                    fallback={
                        <p class={styles.caption}>
                            <Show when={words().strong}>{(strong) => <b>{strong()} </b>}</Show>
                            {words().text}
                        </p>
                    }
                >
                    {(at) => (
                        <p class={styles.caption}>
                            {whenOf(at())}
                            <Show when={at().value === null}>, {nothingIn(metric())}</Show>
                            <Show when={!isWeek() && at().value !== null}>
                                <button
                                    type="button"
                                    data-reads
                                    onClick={() => {
                                        const { to } = at();
                                        setPicked(null);
                                        props.onOpenDay(to);
                                    }}
                                >
                                    See the day
                                </button>
                            </Show>
                        </p>
                    )}
                </Show>
                <Show when={point()}>
                    <button
                        type="button"
                        class={styles.close}
                        data-reads
                        aria-label={`Back to all ${RANGE_NAMES[range()]}`}
                        onClick={() => {
                            setPicked(null);
                            plot.focus({ preventScroll: true });
                        }}
                    >
                        <CloseIcon />
                    </button>
                </Show>
            </div>
            <div
                ref={plot}
                class={styles.plot}
                data-reads
                tabIndex={0}
                role="slider"
                aria-label={`${METRIC_NAMES[metric()]}, ${RANGE_NAMES[range()]}`}
                aria-valuemin={1}
                aria-valuemax={points().length}
                aria-valuenow={(picked() ?? points().length - 1) + 1}
                aria-valuetext={
                    point()
                        ? `${whenOf(point() as ChartPoint)}: ${said(shown())}`
                        : `${said(shown())}, ${[words().strong, words().text].filter(Boolean).join(" ")}`
                }
                onKeyDown={step}
                onPointerDown={press}
                onPointerMove={slide}
                // The page took the touch to scroll, so nothing was meant to be picked.
                onPointerCancel={() => setPicked(null)}
                onClick={tap}
            >
                <div class={styles.axis} aria-hidden="true">
                    <Index each={marksOf(metric(), scale())}>
                        {(mark) => <span style={{ bottom: `${mark().at}%` }}>{mark().text}</span>}
                    </Index>
                </div>
                <div
                    ref={area}
                    class={styles.area}
                    data-picking={point() ? true : undefined}
                    data-thin={points().length > 40 || undefined}
                >
                    <Show when={`${metric()} ${range()}`} keyed>
                        <Index each={points()}>
                            {(at, i) => (
                                <span data-on={picked() === i || undefined}>
                                    <Show when={!isLine(metric()) && at().value}>
                                        {(value) => (
                                            <i
                                                style={{
                                                    "--y": `${heightOf(value(), scale())}%`,
                                                    "--wait": `${Math.min(5, 120 / points().length) * i}ms`,
                                                }}
                                            />
                                        )}
                                    </Show>
                                </span>
                            )}
                        </Index>
                        <Show when={isLine(metric())}>
                            <Line
                                points={points()}
                                heightOf={(value) => heightOf(value, scale())}
                                picked={picked()}
                            />
                        </Show>
                    </Show>
                </div>
            </div>
            <div class={styles.ticks} aria-hidden="true">
                <Index each={ticksOf(points(), range(), props.today)}>
                    {(tick) => (
                        <span
                            data-end={tick().end}
                            style={tick().end ? undefined : { left: `${tick().at}%` }}
                        >
                            {tick().text}
                        </span>
                    )}
                </Index>
            </div>
        </section>
    );
}

interface LineProps {
    points: readonly ChartPoint[];
    heightOf: (value: number) => number;
    picked: number | null;
}

/** It breaks where nothing was typed, and a day on its own is a dot. */
function Line(props: LineProps) {
    const x = (i: number): number => (100 * (i + 0.5)) / props.points.length;
    const valueAt = (i: number): number | null => props.points[i]?.value ?? null;

    const path = (): string =>
        props.points
            .map(({ value }, i) =>
                value === null
                    ? ""
                    : `${valueAt(i - 1) === null ? "M" : "L"}${x(i)} ${100 - props.heightOf(value)}`,
            )
            .join("");
    const dots = (): { left: string; bottom: string }[] =>
        props.points.flatMap(({ value }, i) =>
            value !== null && valueAt(i - 1) === null && valueAt(i + 1) === null
                ? { left: `${x(i)}%`, bottom: `${props.heightOf(value)}%` }
                : [],
        );
    const dot = () => (props.picked === null ? null : valueAt(props.picked));

    return (
        <>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <path d={path()} />
            </svg>
            <Index each={dots()}>{(at) => <b style={at()} />}</Index>
            <Show when={dot()}>
                {(value) => (
                    <b
                        data-on
                        style={{ left: `${x(props.picked ?? 0)}%`, bottom: `${props.heightOf(value())}%` }}
                    />
                )}
            </Show>
        </>
    );
}

interface Tick {
    text: string;
    /** In percent from the left. */
    at: number;
    /** The first and last stay inside the chart. */
    end?: "left" | "right";
}

function ticksOf(points: readonly ChartPoint[], range: Range, today: DayKey): Tick[] {
    const last = points.length - 1;
    const at = (i: number): number => (100 * (i + 0.5)) / points.length;

    if (range === 7) {
        return points.map(({ to }, i) => ({ text: weekdayName(to).slice(0, 3), at: at(i) }));
    }

    return [0, 1, 2, 3].flatMap((third) => {
        const i = Math.round((last * third) / 3);
        const point = points[i];

        return point
            ? {
                  text: point.to === today ? "Today" : shortDate(point.from),
                  at: at(i),
                  end: third === 0 ? "left" : third === 3 ? "right" : undefined,
              }
            : [];
    });
}
