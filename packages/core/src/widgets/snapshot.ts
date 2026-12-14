import { computeStreak, type DaySummary, doneThreshold } from "../days/days";
import { boughtFreezeDays } from "../progression/economy";
import { type LevelProgress, levelOf, xpOf, xpOfRun } from "../progression/level";
import type { RunRecord } from "../run/types";
import type { Palette, Profile, Theme } from "../settings/profile";
import { rolloverHourOn } from "../settings/settings";
import {
    type CalendarDay,
    type DayState,
    type MonthKey,
    monthWeeks,
    newBestDays,
    yearWeeks,
} from "../stats/calendar";
import { historySeries, STATS_METRICS, type StatsMetric, type StatsRange } from "../stats/history";
import { addDays, type DayKey } from "../util/day";

export type WidgetRange = 7 | 14 | 30 | 60;

export const WIDGET_RANGES: readonly WidgetRange[] = [7, 14, 30, 60];
export const WIDGET_DAYS = 7;
export const WIDGET_HISTORY_DAYS = 60;
export const RHO_WARNING_LEADS = { worried: 4, angry: 2 } as const;
/** Legacy snapshot keys give the warning hours for a midnight deadline. */
export const RHO_HOURS = {
    thinking: 14,
    sleepy: 24 - RHO_WARNING_LEADS.worried,
    oops: 24 - RHO_WARNING_LEADS.angry,
} as const;

export interface WidgetCell {
    day: DayKey;
    date: number;
    state: DayState;
    today: boolean;
    newBest: boolean;
    joinLeft: boolean;
    joinRight: boolean;
}

/** What the widgets show on `day` if nothing new happens before it. */
export interface WidgetDay {
    day: DayKey;
    streak: { current: number; longest: number; freezes: number };
    frozenToday: boolean;
    done: boolean;
    bestToday: number | null;
    target: number;
    newRecord: boolean;
    xpToday: number;
    month: MonthKey;
    calendar: (WidgetCell | null)[][];
    /** Monday to Sunday of the week holding `day`. */
    week: WidgetCell[];
}

export interface WidgetSnapshot {
    version: 1;
    /** ISO time. */
    writtenAt: string;
    /** The rollover hour in force today, 0-4. */
    rollover: number;
    /**
     * The rollover hour on each calendar day from today to one past the last entry, so a change
     * dated tomorrow applies on time while the app stays closed.
     */
    rollovers: Record<DayKey, number>;
    theme: Theme;
    palette: Palette;
    moodHours: typeof RHO_HOURS;
    /** WIDGET_DAYS entries, today first. */
    days: WidgetDay[];
    /** The last WIDGET_HISTORY_DAYS days up to today, for each measure. */
    history: Record<StatsMetric, Record<DayKey, number | null>>;
    level: LevelProgress;
}

export interface WidgetInput {
    runs: readonly RunRecord[];
    summaries: ReadonlyMap<DayKey, DaySummary>;
    profile: Profile;
    referenceBest: number;
    today: DayKey;
}

// historySeries has no 60-day range, so take 90 days and keep the last 60.
const HISTORY_SOURCE_RANGE: StatsRange = 90;

/** The Stats screen's range that a widget's range opens: the smallest that covers it. */
export function statsRangeFor(range: WidgetRange): StatsRange {
    return range <= 7 ? 7 : range <= 30 ? 30 : 90;
}

function toCell(cell: CalendarDay): WidgetCell {
    return {
        day: cell.day,
        date: cell.date,
        state: cell.state,
        today: cell.today,
        newBest: cell.newBest,
        joinLeft: cell.joinLeft,
        joinRight: cell.joinRight,
    };
}

/** Everything the widgets draw, worked out ahead for the next WIDGET_DAYS days. */
export function widgetSnapshot(input: WidgetInput, now: Date): WidgetSnapshot {
    const { runs, summaries, profile, today } = input;
    const bests = newBestDays(runs);
    const bought = boughtFreezeDays(profile);
    const target = doneThreshold(input.referenceBest);
    const level = levelOf(xpOf(runs));

    const days = Array.from({ length: WIDGET_DAYS }, (_, i): WidgetDay => {
        const day = addDays(today, i);
        const streak = computeStreak([...summaries.values()], day, bought);
        const summary = summaries.get(day);
        const done = summary?.done ?? false;
        const month = day.slice(0, 7);

        return {
            day,
            streak: { current: streak.current, longest: streak.longest, freezes: streak.freezes },
            frozenToday: streak.frozenDays.includes(day),
            done,
            bestToday: summary?.bestRanked?.digits ?? null,
            target,
            newRecord: done && streak.current > 1 && streak.current === streak.longest,
            xpToday: runs.filter((run) => run.localDay === day).reduce((sum, run) => sum + xpOfRun(run), 0),
            month,
            calendar: monthWeeks(month, summaries, streak.frozenDays, bests, day).map((week) =>
                week.map((cell) => (cell === null ? null : toCell(cell))),
            ),
            week: (yearWeeks(summaries, streak.frozenDays, bests, day).at(-1) ?? []).map(toCell),
        };
    });

    const history = Object.fromEntries(
        STATS_METRICS.map((metric) => [
            metric,
            Object.fromEntries(
                historySeries(runs, metric, HISTORY_SOURCE_RANGE, today)
                    .slice(-WIDGET_HISTORY_DAYS)
                    .map((point) => [point.start, point.value]),
            ),
        ]),
    ) as WidgetSnapshot["history"];

    return {
        version: 1,
        writtenAt: now.toISOString(),
        rollover: rolloverHourOn(profile.rollover, today),
        rollovers: Object.fromEntries(
            Array.from({ length: WIDGET_DAYS + 1 }, (_, i) => {
                const day = addDays(today, i);

                return [day, rolloverHourOn(profile.rollover, day)];
            }),
        ),
        theme: profile.theme,
        palette: profile.palette,
        moodHours: RHO_HOURS,
        days,
        history,
        level,
    };
}
