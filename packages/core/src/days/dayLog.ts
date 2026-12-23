import { isRanked, type Run } from "../account/run";
import { addDays, type DayKey, daysBetween } from "../util/day";
import { sizeOf } from "../util/span";
import { daysDone } from "./goal";

export interface LoggedDay {
    /** In the order they were finished. */
    runs: Run[];
    /** It counted for the streak. */
    done: boolean;
    /** The ranked run that beat every day before, by its id. */
    record: string | null;
}

/** Everything that was typed, by day. */
export interface DayLog {
    /** Oldest first, and only days something was typed on. */
    days: ReadonlyMap<DayKey, LoggedDay>;
    first: DayKey | null;
    /** Days in a row. */
    longest: number;
    digits: number;
    ms: number;
}

/**
 * - `distance`: the furthest run from digit 1.
 * - `digits`: all that were typed from memory.
 * - `pace`: ranked digits a second.
 * - `accuracy`: right digits out of all keys, in percent.
 */
export const METRICS = ["distance", "digits", "pace", "accuracy"] as const;
export type Metric = (typeof METRICS)[number];

/** Up to today, in days. */
export const RANGES = [7, 30, 90, 365] as const;
export type Range = (typeof RANGES)[number];

export interface ChartPoint {
    from: DayKey;
    to: DayKey;
    /** Null when nothing on those days counts. */
    value: number | null;
}

/** Ranges longer than this have a point for each week. */
const DAILY = 30;

const sum = (runs: readonly Run[], of: (run: Run) => number): number =>
    runs.reduce((all, run) => all + of(run), 0);

const furthest = (runs: readonly Run[]): number => Math.max(...runs.map((run) => run.to));

/** Digits typed from memory, once for each time. */
export function digitsIn(run: Run): number {
    return run.earned.reduce((all, span) => all + sizeOf(span), 0);
}

function longestIn(done: ReadonlySet<DayKey>): number {
    let longest = 0;
    let days = 0;
    let last: DayKey | null = null;

    for (const day of [...done].sort()) {
        days = last !== null && addDays(last, 1) === day ? days + 1 : 1;
        longest = Math.max(longest, days);
        last = day;
    }

    return longest;
}

export function dayLogOf(runs: readonly Run[]): DayLog {
    const done = daysDone(runs);
    const days = new Map<DayKey, LoggedDay>();
    let best = 0;

    for (const run of [...runs].sort((a, b) => a.day.localeCompare(b.day) || a.at - b.at)) {
        const day = days.get(run.day);

        if (day) {
            day.runs.push(run);
        } else {
            days.set(run.day, { runs: [run], done: done.has(run.day), record: null });
        }
    }

    for (const day of days.values()) {
        const [top] = day.runs.filter((run) => run.mode === "ranked").sort((a, b) => b.to - a.to);

        if (top && top.to > best) {
            day.record = best > 0 ? top.id : null;
            best = top.to;
        }
    }

    return {
        days,
        first: days.keys().next().value ?? null,
        longest: longestIn(done),
        digits: sum(runs, digitsIn),
        ms: sum(runs, (run) => run.ms ?? 0),
    };
}

/** One number for all days between two, both included. Null when nothing on them counts. */
export function measure(days: DayLog["days"], metric: Metric, from: DayKey, to: DayKey): number | null {
    const runs: Run[] = [];

    for (let left = daysBetween(from, to), day = from; left >= 0; left--, day = addDays(day, 1)) {
        runs.push(...(days.get(day)?.runs ?? []));
    }

    if (metric === "distance") {
        const far = runs.filter((run) => isRanked(run.mode));

        return far.length > 0 ? furthest(far) : null;
    }

    if (metric === "pace") {
        const timed = runs.filter((run) => run.mode === "ranked" && run.ms !== null);
        const ms = sum(timed, (run) => run.ms ?? 0);

        return ms > 0 ? (1000 * sum(timed, (run) => run.to)) / ms : null;
    }

    const digits = sum(runs, digitsIn);

    if (metric === "digits" || digits === 0) {
        return digits > 0 ? digits : null;
    }

    return (100 * digits) / (digits + sum(runs, (run) => run.slips.length));
}

export function chartOf(log: DayLog, metric: Metric, range: Range, today: DayKey): ChartPoint[] {
    const size = range > DAILY ? 7 : 1;
    const points = Math.floor(range / size);

    return Array.from({ length: points }, (_, i) => {
        const to = addDays(today, -(points - 1 - i) * size);
        const from = addDays(to, 1 - size);

        return { from, to, value: measure(log.days, metric, from, to) };
    });
}

/** The number for the range and for the one before it, when the player was already there for all of that. */
export function compare(
    log: DayLog,
    metric: Metric,
    range: Range,
    today: DayKey,
): Record<"now" | "before", number | null> {
    const start = addDays(today, 1 - 2 * range);
    const isOldEnough = log.first !== null && log.first <= start;

    return {
        now: measure(log.days, metric, addDays(today, 1 - range), today),
        before: isOldEnough ? measure(log.days, metric, start, addDays(today, -range)) : null,
    };
}
