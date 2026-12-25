import type { Run } from "../account/run";
import { freezesIn } from "../rewards/freezes";
import type { Entry } from "../rewards/ledger";
import { addDays, type DayKey } from "../util/day";
import { chartOf, type DayLog, dayLogOf, METRICS, type Metric, measure } from "./dayLog";
import { goalOn } from "./goal";
import { streakOf } from "./streak";

/** How far home-screen widgets and reminders can go on while the app stays closed, today included. */
export const DAYS_AHEAD = 8;

/** The stretches a widget can show, in days. The last two have a point for each week, once there are enough of them. */
export const STRETCHES = [7, 14, 30, 90, 365] as const;
export type Stretch = (typeof STRETCHES)[number];

export interface Glance {
    points: readonly (number | null)[];
    /** One number for all of it. Null when nothing on those days counts. */
    all: number | null;
    /** The first day of the first point. */
    from: DayKey;
}

/** What a day looks like if nothing is typed from now on. */
export interface DayAhead {
    day: DayKey;
    streak: number;
    /** It has a lesson or the goal. */
    done: boolean;
    /** The day's goal in Ranked. */
    goal: number;
    /** Freezes that are left when it begins. */
    freezes: number;
    /** Every day so far of its month and its week that something happened on. */
    marks: Readonly<Record<DayKey, "done" | "frozen" | "played">>;
    charts: Readonly<Record<Metric, Readonly<Record<Stretch, Glance>>>>;
}

/** Someone new gets a chart of only the days they have been here, but of a week at least. */
function glanceOf(log: DayLog, metric: Metric, span: Stretch, day: DayKey): Glance {
    const first = log.first ?? day;
    // Weeks would be only a few bars.
    const isShort = first > addDays(day, -30);
    const range = span === 7 ? span : span === 14 || isShort ? 30 : span;
    const points = chartOf(log, metric, range, day)
        .slice(-span)
        .filter(({ to }) => to >= first || to > addDays(day, -7));
    const from = points[0]?.from ?? day;

    return { points: points.map(({ value }) => value), all: measure(log.days, metric, from, day), from };
}

const byKey = <Key extends string | number, T>(keys: readonly Key[], of: (key: Key) => T): Record<Key, T> =>
    Object.fromEntries(keys.map((key) => [key, of(key)])) as Record<Key, T>;

/** Today and the days after it, worked out ahead for what shows while the app is closed. */
export function daysAhead(runs: readonly Run[], entries: readonly Entry[], today: DayKey): DayAhead[] {
    const log = dayLogOf(runs);
    const done = new Set([...log.days].filter(([, { done }]) => done).map(([day]) => day));
    const got = freezesIn(entries);

    return Array.from({ length: DAYS_AHEAD }, (_, i): DayAhead => {
        const day = addDays(today, i);
        const streak = streakOf(done, got, day);
        const marks: Record<DayKey, "done" | "frozen" | "played"> = {};
        // A week can begin in the month before.
        const oldest = [`${day.slice(0, 7)}-01`, addDays(day, -6)].sort()[0] ?? day;

        for (let one = oldest; one <= day; one = addDays(one, 1)) {
            const isFrozen = streak.forgiven.has(one);

            if (isFrozen || log.days.has(one)) {
                marks[one] = done.has(one) ? "done" : isFrozen ? "frozen" : "played";
            }
        }

        return {
            day,
            streak: streak.days,
            done: done.has(day),
            goal: goalOn(runs, day),
            freezes: streak.freezes,
            marks,
            charts: byKey(METRICS, (metric) => byKey(STRETCHES, (span) => glanceOf(log, metric, span, day))),
        };
    });
}
