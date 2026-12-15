import type { DaySummary } from "../days/days";
import { countsAsRanked, type RankedMode } from "../run/personalBest";
import { accuracy, dps } from "../run/stats";
import type { RunRecord } from "../run/types";
import { addDays, type DayKey } from "../util/day";

export type StatsMetric = "best" | "digits" | "pace" | "accuracy";
/** 365 stands for the 52 weeks ending with this one. */
export type StatsRange = 7 | 30 | 90 | 365;

export const STATS_METRICS: readonly StatsMetric[] = ["best", "digits", "pace", "accuracy"];
export const STATS_RANGES: readonly StatsRange[] = [7, 30, 90, 365];

const YEAR_WEEKS = 52;
const PERCENT = 100;

export interface StatsPoint {
    /** The day, or the week's Monday. */
    start: DayKey;
    /** The same day, or the week's Sunday. */
    end: DayKey;
    /** Digits for best and digits, digits/s for pace, 0–100 for accuracy; null when nothing qualifies. */
    value: number | null;
    /** Best run only: the mode that set the value. */
    mode: RankedMode | null;
}

export interface RangeSummary {
    daysDone: number;
    days: number;
    digits: number;
    timeMs: number;
    runs: number;
}

/** Running totals for one stretch of days; every metric reads from them. */
interface Totals {
    best: number | null;
    bestMode: RankedMode | null;
    /** Non-lesson runs: digits typed and accuracy. */
    typed: number;
    mistakes: number;
    typedRuns: number;
    /** Ranked and No mercy runs with digits: pace. */
    rankedDigits: number;
    rankedMs: number;
}

function emptyTotals(): Totals {
    return { best: null, bestMode: null, typed: 0, mistakes: 0, typedRuns: 0, rankedDigits: 0, rankedMs: 0 };
}

function add(totals: Totals, run: RunRecord): void {
    if (run.mode !== "lesson") {
        totals.typed += run.digits;
        totals.mistakes += run.mistakes.length;
        totals.typedRuns += 1;
    }

    if (countsAsRanked(run.mode)) {
        if (totals.best === null || run.digits > totals.best) {
            totals.best = run.digits;
            totals.bestMode = run.mode === "noMercy" ? "noMercy" : "ranked";
        }

        if (run.digits > 0 && run.durationMs > 0) {
            totals.rankedDigits += run.digits;
            totals.rankedMs += run.durationMs;
        }
    }
}

function metricValue(totals: Totals, metric: StatsMetric): number | null {
    switch (metric) {
        case "best":
            return totals.best;
        case "digits":
            return totals.typedRuns > 0 ? totals.typed : null;
        case "pace":
            return totals.rankedMs > 0 ? dps(totals.rankedDigits, totals.rankedMs) : null;
        case "accuracy":
            return totals.typed + totals.mistakes > 0
                ? PERCENT * accuracy(totals.typed, totals.mistakes)
                : null;
    }
}

export function dailyRates(runs: readonly RunRecord[], day: DayKey) {
    const totals = emptyTotals();
    for (const run of runs) {
        if (run.localDay === day) add(totals, run);
    }
    return { pace: metricValue(totals, "pace"), accuracy: metricValue(totals, "accuracy") };
}

/** Monday on or before `day`. */
export function weekStart(day: DayKey): DayKey {
    const [y, m, d] = day.split("-").map(Number) as [number, number, number];
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();

    return addDays(day, -((weekday + 6) % 7));
}

/** The first day a range includes. */
export function rangeStart(range: StatsRange, today: DayKey): DayKey {
    return range === 365 ? addDays(weekStart(today), -(YEAR_WEEKS - 1) * 7) : addDays(today, -(range - 1));
}

function byDay(runs: readonly RunRecord[]): Map<DayKey, RunRecord[]> {
    const index = new Map<DayKey, RunRecord[]>();

    for (const run of runs) {
        const list = index.get(run.localDay);

        if (list === undefined) {
            index.set(run.localDay, [run]);
        } else {
            list.push(run);
        }
    }

    return index;
}

function totalsFor(index: Map<DayKey, RunRecord[]>, from: DayKey, to: DayKey): Totals {
    const totals = emptyTotals();

    for (let day = from; day <= to; day = addDays(day, 1)) {
        for (const run of index.get(day) ?? []) {
            add(totals, run);
        }
    }

    return totals;
}

/** Oldest first: one point per day, or one per week for a year. */
export function historySeries(
    runs: readonly RunRecord[],
    metric: StatsMetric,
    range: StatsRange,
    today: DayKey,
): StatsPoint[] {
    const index = byDay(runs);
    const step = range === 365 ? 7 : 1;
    const points: StatsPoint[] = [];

    for (let start = rangeStart(range, today); start <= today; start = addDays(start, step)) {
        const end = addDays(start, step - 1);
        const totals = totalsFor(index, start, end);

        points.push({
            start,
            end,
            value: metricValue(totals, metric),
            mode: metric === "best" ? totals.bestMode : null,
        });
    }

    return points;
}

/** The whole range in one number: the best, the total, or total over total for pace and accuracy. */
export function seriesSummary(
    runs: readonly RunRecord[],
    metric: StatsMetric,
    range: StatsRange,
    today: DayKey,
): number | null {
    return metricValue(totalsFor(byDay(runs), rangeStart(range, today), today), metric);
}

export function rangeSummary(
    runs: readonly RunRecord[],
    summaries: ReadonlyMap<DayKey, DaySummary>,
    range: StatsRange,
    today: DayKey,
): RangeSummary {
    const from = rangeStart(range, today);
    const result: RangeSummary = { daysDone: 0, days: 0, digits: 0, timeMs: 0, runs: 0 };

    for (let day = from; day <= today; day = addDays(day, 1)) {
        result.days += 1;

        if (summaries.get(day)?.done === true) {
            result.daysDone += 1;
        }
    }

    for (const run of runs) {
        if (run.localDay < from || run.localDay > today) {
            continue;
        }

        result.runs += 1;
        result.timeMs += run.durationMs;
        result.digits += run.mode === "lesson" ? 0 : run.digits;
    }

    return result;
}
