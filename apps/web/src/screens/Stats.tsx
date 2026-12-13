import { useSearchParams } from "@solidjs/router";
import {
    historySeries,
    rangeSummary,
    STATS_METRICS,
    STATS_RANGES,
    type StatsMetric,
    type StatsRange,
    seriesSummary,
} from "@spidrun/core";
import { createMemo, createSignal, For, type JSX, Show } from "solid-js";

import HistoryChart from "../components/HistoryChart/HistoryChart";
import Page from "../components/Page/Page";
import Rho from "../components/Rho/Rho";
import { formatDuration } from "../lib/format";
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
const SUMMARY_WORDS: Record<StatsMetric, string> = {
    best: "best",
    digits: "total",
    pace: "overall",
    accuracy: "overall",
};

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
    return (
        <fieldset class={styles.choice}>
            <legend class={styles.hidden}>{p.legend}</legend>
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
        setParams({ metric: undefined });
    };

    const chooseRange = (next: StatsRange): void => {
        setStoredRange(next);
        writeString(RANGE_KEY, String(next));
        setParams({ range: undefined });
    };

    const points = createMemo(() => historySeries(app.runs(), metric(), range(), app.today()));
    const summary = createMemo(() => rangeSummary(app.runs(), app.summaries(), range(), app.today()));
    const chartSummary = (): string => {
        const value = seriesSummary(app.runs(), metric(), range(), app.today());

        return value === null
            ? "No runs in this range"
            : `${formatMetric(metric(), value)} ${SUMMARY_WORDS[metric()]}`;
    };

    return (
        <Page title="Stats" tab>
            <Show
                when={app.runs().length > 0}
                fallback={
                    <div class={styles.empty}>
                        <Rho mood="thinking" size={72} />
                        <p>Play a run and your days start filling in.</p>
                    </div>
                }
            >
                <section id="history" class={styles.section} aria-labelledby="stats-history">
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
                    <dl class={styles.summary} data-stats-summary>
                        <div>
                            <dt>Days done</dt>
                            <dd>
                                {summary().daysDone} / {summary().days}
                            </dd>
                        </div>
                        <div>
                            <dt>Digits typed</dt>
                            <dd>{summary().digits}</dd>
                        </div>
                        <div>
                            <dt>Time practised</dt>
                            <dd>{formatDuration(summary().timeMs)}</dd>
                        </div>
                        <div>
                            <dt>Runs</dt>
                            <dd>{summary().runs}</dd>
                        </div>
                    </dl>
                    <HistoryChart
                        points={points()}
                        kind={metric() === "best" || metric() === "digits" ? "bars" : "line"}
                        format={(value) => formatMetric(metric(), value)}
                        summary={chartSummary()}
                    />
                </section>
            </Show>
        </Page>
    );
}
