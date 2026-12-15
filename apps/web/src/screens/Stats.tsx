import { useLocation, useSearchParams } from "@solidjs/router";
import {
    addMonths,
    type DayKey,
    dayDetail,
    firstMonth,
    historySeries,
    type MonthKey,
    monthWeeks,
    newBestDays,
    rangeSummary,
    STATS_METRICS,
    STATS_RANGES,
    type StatsMetric,
    type StatsRange,
    seriesSummary,
    yearWeeks,
} from "@spidrun/core";
import {
    createEffect,
    createMemo,
    createSignal,
    For,
    type JSX,
    on,
    onCleanup,
    onMount,
    Show,
} from "solid-js";

import Calendar from "../components/Calendar/Calendar";
import HistoryChart from "../components/HistoryChart/HistoryChart";
import Icon from "../components/Icon/Icon";
import Page from "../components/Page/Page";
import Rho from "../components/Rho/Rho";
import YearStrip from "../components/YearStrip/YearStrip";
import { flip } from "../lib/flip";
import { formatDuration, formatLongDay, formatMonth } from "../lib/format";
import { readString, writeString } from "../lib/storage";
import { useAppState } from "../state/AppState";
import styles from "./Stats.module.scss";

const METRIC_KEY = "spidrun:statsMetric";
const RANGE_KEY = "spidrun:statsRange";
const DEFAULT_METRIC: StatsMetric = "best";
const DEFAULT_RANGE: StatsRange = 30;

const METRIC_NAMES: Record<StatsMetric, string> = {
    best: "Best run",
    digits: "Digits typed",
    pace: "Pace",
    accuracy: "Accuracy",
};
const RANGE_NAMES: Record<StatsRange, string> = { 7: "7 days", 30: "30 days", 90: "90 days", 365: "1 year" };
/** How the whole range reads in the chart's readout. */
/** What a point without a value lacks. */
const EMPTY_WORDS: Record<StatsMetric, string> = {
    best: "No runs",
    digits: "No digits typed",
    pace: "No runs",
    accuracy: "No digits typed",
};
const SUMMARY_WORDS: Record<StatsMetric, string> = {
    best: "best",
    digits: "total",
    pace: "overall",
    accuracy: "overall",
};

function DayPanel(p: { runs: Parameters<typeof dayDetail>[0]; day: DayKey }): JSX.Element {
    const app = useAppState();
    const detail = createMemo(() => dayDetail(p.runs, p.day));
    const items = (): { label: string; value: string }[] => [
        ...(detail().bestRanked === null
            ? []
            : [{ label: "Best Ranked", value: String(detail().bestRanked) }]),
        ...(detail().bestNoMercy === null
            ? []
            : [{ label: "Best No mercy", value: String(detail().bestNoMercy) }]),
        { label: "Runs", value: String(detail().runs) },
        { label: "Digits", value: String(detail().digits) },
        { label: "Time", value: formatDuration(detail().timeMs) },
        ...(["accuracy", "pace"] as const).flatMap((metric) => {
            const value = detail()[metric];
            return value === null
                ? []
                : [
                      {
                          label: metric === "pace" ? "Ranked pace" : "Accuracy",
                          value: formatMetric(metric, value),
                      },
                  ];
        }),
    ];

    return (
        <div class={styles.detail} data-day-detail>
            <h3>{formatLongDay(p.day)}</h3>
            <p class={styles.note}>
                {app.streak().frozenDays.includes(p.day)
                    ? "Streak frozen"
                    : app.summaries().get(p.day)?.done
                      ? "Day complete"
                      : detail().runs === 0
                        ? "No activity"
                        : "Played"}
            </p>
            <dl>
                <For each={items()}>
                    {(item) => (
                        <div>
                            <dt>{item.label}</dt>
                            <dd>{item.value}</dd>
                        </div>
                    )}
                </For>
            </dl>
            <Show when={detail().challengePassed}>
                <p class={styles.note}>
                    <Icon name="flag" size={16} stroke={2.5} />
                    Challenge passed
                </p>
            </Show>
        </div>
    );
}

function asMetric(value: unknown): StatsMetric | null {
    return STATS_METRICS.find((metric) => metric === value) ?? null;
}

function asRange(value: unknown): StatsRange | null {
    return STATS_RANGES.find((range) => String(range) === value) ?? null;
}

function formatMetric(metric: StatsMetric, value: number): string {
    switch (metric) {
        case "best":
        case "digits":
            return String(Math.round(value));
        case "pace":
            return `${value.toFixed(1)}/s`;
        case "accuracy":
            return `${Math.round(value)}%`;
    }
}

interface ChoiceProps<T extends string | number> {
    legend: string;
    name: string;
    options: readonly T[];
    names: Record<T, string>;
    value: T;
    onChoose(value: T): void;
}

/** A row of radio buttons drawn as one segmented control. */
function Choice<T extends string | number>(p: ChoiceProps<T>): JSX.Element {
    let field: HTMLFieldSetElement | undefined;
    const [pill, setPill] = createSignal<{ x: number; width: number } | null>(null);
    // Glides only after the first placement, so it doesn't sweep in on load.
    const [ready, setReady] = createSignal(false);

    // One pill slides under the chosen option, measured from the option itself.
    const measure = (): void => {
        const chosen = field?.querySelector<HTMLElement>("label[data-selected]");

        if (chosen) {
            setPill({ x: chosen.offsetLeft, width: chosen.offsetWidth });
        }
    };

    createEffect(on(() => p.value, measure));

    onMount(() => {
        requestAnimationFrame(() => setReady(true));

        if (typeof ResizeObserver === "undefined" || !field) {
            return;
        }

        const observer = new ResizeObserver(measure);
        observer.observe(field);
        onCleanup(() => observer.disconnect());
    });

    return (
        <fieldset class={styles.choice} ref={field}>
            <legend class={styles.hidden}>{p.legend}</legend>
            <span
                class={styles.pill}
                data-choice-pill
                data-ready={ready() ? "" : undefined}
                style={{ width: `${pill()?.width ?? 0}px`, transform: `translateX(${pill()?.x ?? 0}px)` }}
            />
            <For each={p.options}>
                {(option) => (
                    <label data-selected={p.value === option ? "" : undefined}>
                        <input
                            type="radio"
                            name={p.name}
                            checked={p.value === option}
                            onChange={() => p.onChoose(option)}
                        />
                        {p.names[option]}
                    </label>
                )}
            </For>
        </fieldset>
    );
}

export default function Stats(): JSX.Element {
    const app = useAppState();
    const [params, setParams] = useSearchParams();
    const [storedMetric, setStoredMetric] = createSignal(asMetric(readString(METRIC_KEY)) ?? DEFAULT_METRIC);
    const [storedRange, setStoredRange] = createSignal(asRange(readString(RANGE_KEY)) ?? DEFAULT_RANGE);

    // A link's choice holds for this visit only; picking on screen saves it.
    const metric = (): StatsMetric => asMetric(params.metric) ?? storedMetric();
    const range = (): StatsRange => asRange(params.range) ?? storedRange();

    const chooseMetric = (next: StatsMetric): void => {
        setStoredMetric(next);
        writeString(METRIC_KEY, next);
        setParams({ metric: undefined }, { replace: true });
    };

    const chooseRange = (next: StatsRange): void => {
        setStoredRange(next);
        writeString(RANGE_KEY, String(next));
        setParams({ range: undefined }, { replace: true });
    };

    const location = useLocation();

    // Widgets and the streak chip link straight to a section.
    // History appears once runs load, so a cold start retries when they arrive.
    createEffect(() => {
        const id = location.hash.replace(/^#/, "");
        app.runs().length;

        if (id !== "") {
            document.getElementById(id)?.scrollIntoView({ block: "start" });
        }
    });

    const thisMonth = (): MonthKey => app.today().slice(0, 7);
    const [month, setMonth] = createSignal<MonthKey>(thisMonth());
    const [selected, setSelected] = createSignal<DayKey | null>(null);
    const bests = createMemo(() => newBestDays(app.runs()));
    const weeks = createMemo(() =>
        monthWeeks(month(), app.summaries(), app.streak().frozenDays, bests(), app.today()),
    );
    const year = createMemo(() => yearWeeks(app.summaries(), app.streak().frozenDays, bests(), app.today()));

    const earliest = (): MonthKey => firstMonth(app.runs(), app.today());

    let calendar: HTMLElement | undefined;

    // Opening a day or a month of a different height moves everything below it: let it glide.
    const relayout = (update: () => void): void => {
        const page = calendar?.parentElement;

        if (page) {
            flip(page, update);
        } else {
            update();
        }
    };

    // Months before the first run hold nothing, so the view never goes there.
    const showMonth = (next: MonthKey): void => {
        relayout(() => {
            setMonth(next < earliest() ? earliest() : next);
            setSelected(null);
        });
    };

    // A screen left open past midnight on the last day follows the new month.
    createEffect(on(thisMonth, (current) => showMonth(current), { defer: true }));

    const points = createMemo(() => historySeries(app.runs(), metric(), range(), app.today()));
    const summary = createMemo(() => rangeSummary(app.runs(), app.summaries(), range(), app.today()));
    const chartSummary = (): { value: string; caption: string } => {
        const value = seriesSummary(app.runs(), metric(), range(), app.today());
        const span = RANGE_NAMES[range()];

        return value === null
            ? { value: "–", caption: `No runs in ${span}` }
            : { value: formatMetric(metric(), value), caption: `${SUMMARY_WORDS[metric()]} in ${span}` };
    };

    return (
        <Page title="Stats" tab>
            <section id="calendar" class={styles.section} aria-labelledby="stats-calendar" ref={calendar}>
                <h2 id="stats-calendar">Calendar</h2>
                <Calendar
                    weeks={weeks()}
                    title={formatMonth(month())}
                    canPrev={month() > earliest()}
                    canNext={month() < thisMonth()}
                    onMove={(step) => showMonth(addMonths(month(), step))}
                    selected={selected()}
                    onSelect={(day) =>
                        relayout(() => setSelected((current) => (current === day ? null : day)))
                    }
                />
                <Show when={selected()}>{(day) => <DayPanel runs={app.runs()} day={day()} />}</Show>
                <div data-flip>
                    <YearStrip weeks={year()} onPickWeek={(monday) => showMonth(monday.slice(0, 7))} />
                </div>
            </section>
            <Show
                when={app.runs().length > 0}
                fallback={
                    <div class={styles.empty} data-flip>
                        <Rho mood="thinking" size={72} />
                        <p>Play a run and your days start filling in.</p>
                    </div>
                }
            >
                <section id="history" class={styles.section} aria-labelledby="stats-history" data-flip>
                    <h2 id="stats-history">History</h2>
                    <Choice
                        legend="Metric"
                        name="stats-metric"
                        options={STATS_METRICS}
                        names={METRIC_NAMES}
                        value={metric()}
                        onChoose={chooseMetric}
                    />
                    <Choice
                        legend="Range"
                        name="stats-range"
                        options={STATS_RANGES}
                        names={RANGE_NAMES}
                        value={range()}
                        onChoose={chooseRange}
                    />
                    <HistoryChart
                        points={points()}
                        kind={metric() === "best" || metric() === "digits" ? "bars" : "line"}
                        format={(value) => formatMetric(metric(), value)}
                        summary={chartSummary()}
                        empty={EMPTY_WORDS[metric()]}
                        aside={
                            <p class={styles.summary} data-stats-summary>
                                {summary().runs} {summary().runs === 1 ? "run" : "runs"} ·{" "}
                                {formatDuration(summary().timeMs)} practised
                            </p>
                        }
                    />
                </section>
            </Show>
        </Page>
    );
}
