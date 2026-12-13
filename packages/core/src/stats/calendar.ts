import type { DaySummary } from "../days/days";
import { countsAsRanked, type RankedMode } from "../run/personalBest";
import type { RunRecord } from "../run/types";
import { addDays, type DayKey } from "../util/day";
import { weekStart } from "./history";

export type DayState = "done" | "frozen" | "played" | "empty" | "future";
/** "YYYY-MM". */
export type MonthKey = string;

export interface CalendarDay {
    day: DayKey;
    /** Day of the month, 1–31. */
    date: number;
    state: DayState;
    /** Runs were played that day, even when a freeze or the target sets the state. */
    hasRuns: boolean;
    today: boolean;
    challenge: boolean;
    newBest: boolean;
    /** Streak band: joins the neighbour in the same row; done and frozen days only. */
    joinLeft: boolean;
    joinRight: boolean;
}

const YEAR_WEEKS = 52;
const BANDED: ReadonlySet<DayState> = new Set(["done", "frozen"]);

function pad(n: number): string {
    return String(n).padStart(2, "0");
}

export function addMonths(month: MonthKey, n: number): MonthKey {
    const [y, m] = month.split("-").map(Number) as [number, number];
    const index = y * 12 + (m - 1) + n;

    return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

/** The oldest run's month, or today's when there are no runs. */
export function firstMonth(runs: readonly RunRecord[], today: DayKey): MonthKey {
    let first = today;

    for (const run of runs) {
        if (run.localDay < first) {
            first = run.localDay;
        }
    }

    return first.slice(0, 7);
}

/** Days where a run beat every earlier run of its own mode; a mode's first run counts. */
export function newBestDays(runs: readonly RunRecord[]): Set<DayKey> {
    const best = new Map<RankedMode, number>();
    const days = new Set<DayKey>();

    for (const run of [...runs].sort((a, b) => a.createdAt - b.createdAt)) {
        if (!countsAsRanked(run.mode)) {
            continue;
        }

        const before = best.get(run.mode);

        if (before === undefined || run.digits > before) {
            best.set(run.mode, run.digits);
            days.add(run.localDay);
        }
    }

    return days;
}

function dayState(
    day: DayKey,
    summaries: ReadonlyMap<DayKey, DaySummary>,
    frozen: ReadonlySet<DayKey>,
    today: DayKey,
): DayState {
    if (day > today) {
        return "future";
    }

    if (summaries.get(day)?.done === true) {
        return "done";
    }

    if (frozen.has(day)) {
        return "frozen";
    }

    return summaries.has(day) ? "played" : "empty";
}

function calendarDay(
    day: DayKey,
    summaries: ReadonlyMap<DayKey, DaySummary>,
    frozen: ReadonlySet<DayKey>,
    bests: ReadonlySet<DayKey>,
    today: DayKey,
): CalendarDay {
    return {
        day,
        date: Number(day.slice(8, 10)),
        state: dayState(day, summaries, frozen, today),
        hasRuns: summaries.has(day),
        today: day === today,
        challenge: summaries.get(day)?.challengePassed === true,
        newBest: bests.has(day),
        joinLeft: false,
        joinRight: false,
    };
}

/** Sets each row's band joins in place. */
function joinBands<T extends CalendarDay | null>(row: T[]): T[] {
    for (let i = 0; i + 1 < row.length; i++) {
        const left = row[i];
        const right = row[i + 1];

        if (left && right && BANDED.has(left.state) && BANDED.has(right.state)) {
            left.joinRight = true;
            right.joinLeft = true;
        }
    }

    return row;
}

/** Monday-to-Sunday rows of seven; null outside the month. */
export function monthWeeks(
    month: MonthKey,
    summaries: ReadonlyMap<DayKey, DaySummary>,
    frozenDays: readonly DayKey[],
    bests: ReadonlySet<DayKey>,
    today: DayKey,
): (CalendarDay | null)[][] {
    const frozen = new Set(frozenDays);
    const first = `${month}-01`;
    const weeks: (CalendarDay | null)[][] = [];

    for (let start = weekStart(first); start.slice(0, 7) <= month; start = addDays(start, 7)) {
        const row: (CalendarDay | null)[] = [];

        for (let i = 0; i < 7; i++) {
            const day = addDays(start, i);
            row.push(day.slice(0, 7) === month ? calendarDay(day, summaries, frozen, bests, today) : null);
        }

        weeks.push(joinBands(row));
    }

    return weeks;
}

/** The 52 Monday-to-Sunday rows ending with this week. */
export function yearWeeks(
    summaries: ReadonlyMap<DayKey, DaySummary>,
    frozenDays: readonly DayKey[],
    bests: ReadonlySet<DayKey>,
    today: DayKey,
): CalendarDay[][] {
    const frozen = new Set(frozenDays);
    const first = addDays(weekStart(today), -(YEAR_WEEKS - 1) * 7);

    return Array.from({ length: YEAR_WEEKS }, (_, w) =>
        joinBands(
            Array.from({ length: 7 }, (_, i) =>
                calendarDay(addDays(first, w * 7 + i), summaries, frozen, bests, today),
            ),
        ),
    );
}
