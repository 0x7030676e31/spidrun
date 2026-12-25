import type { DayKey, LoggedDay, Metric, Mode, Range } from "@spidrun/core";

import { count, percent } from "../../lib/format";

export const METRIC_NAMES: Record<Metric, string> = {
    distance: "Distance",
    digits: "Digits",
    pace: "Pace",
    accuracy: "Accuracy",
};

export const RANGE_NAMES: Record<Range, string> = {
    7: "7 days",
    30: "30 days",
    90: "90 days",
    365: "1 year",
};

/** Where there is only room for a few letters. */
export const RANGE_SHORT: Record<Range, string> = {
    7: "7d",
    30: "30d",
    90: "90d",
    365: "1y",
};

export const MODE_NAMES: Record<Mode, string> = {
    learn: "Lesson",
    pass: "Perfect pass",
    checkpoint: "Checkpoint",
    practice: "Practice",
    place: "What you knew",
    review: "Review",
    sequence: "Sequence",
    ranked: "Ranked",
    mercy: "No Mercy",
};

const WHOLE: Record<Metric, string> = {
    distance: "Furthest",
    digits: "Typed",
    pace: "Ranked pace",
    accuracy: "Correct",
};

const MORE: Record<Metric, readonly [up: string, down: string]> = {
    distance: ["further", "less far"],
    digits: ["more", "fewer"],
    pace: ["faster", "slower"],
    accuracy: ["better", "lower"],
};

/** "2 h 5 min", and only whole hours from ten on. */
export function hours(ms: number): string {
    const minutes = Math.round(ms / 60_000);

    if (minutes < 1) {
        return "under a minute";
    }

    if (minutes < 60) {
        return `${minutes} min`;
    }

    if (minutes >= 600) {
        return `${count(Math.round(minutes / 60))} hours`;
    }

    return [`${Math.floor(minutes / 60)} h`, minutes % 60 > 0 && `${minutes % 60} min`]
        .filter(Boolean)
        .join(" ");
}

export function days(n: number): string {
    return `${count(n)} ${n === 1 ? "day" : "days"}`;
}

export function digits(n: number): string {
    return `${count(n)} ${n === 1 ? "digit" : "digits"}`;
}

export function amountOf(metric: Metric, value: number): string {
    if (metric === "accuracy") {
        return percent(value);
    }

    return metric === "pace" ? value.toFixed(1) : count(Math.round(value));
}

/** Said for a stretch without a number: some only look at runs from the first digit. */
export const nothingIn = (metric: Metric): string =>
    metric === "distance" || metric === "pace" ? "no ranked run" : "nothing typed";

export function unitOf(metric: Metric, value: number): string {
    if (metric === "accuracy") {
        return "";
    }

    return metric === "pace" ? "per second" : Math.round(value) === 1 ? "digit" : "digits";
}

/** What the big number is, or how it compares with the stretch before. `strong` comes first. */
export function caption(
    metric: Metric,
    range: Range,
    { now, before }: Record<"now" | "before", number | null>,
): { strong?: string; text: string } {
    const span = RANGE_NAMES[range];

    if (now === null) {
        const nothing = nothingIn(metric);

        return { text: `${nothing.charAt(0).toUpperCase()}${nothing.slice(1)} in the last ${span}` };
    }

    if (before === null) {
        return { text: `${WHOLE[metric]} in ${span}` };
    }

    const by = Math.abs(now - before);
    const size =
        metric === "digits"
            ? `${count(Math.round((100 * by) / before))}%`
            : metric === "accuracy"
              ? by.toFixed(1)
              : amountOf(metric, by);

    return Number.parseFloat(size) === 0
        ? { text: `Same as the ${span} before` }
        : {
              strong: `${size} ${MORE[metric][now > before ? 0 : 1]}`,
              text: `than the ${span} before`,
          };
}

/** Under a day's name: all of it in one line. */
export function sumOf(typed: number, ms: number, isToday: boolean): string {
    if (typed === 0) {
        return isToday ? "Nothing yet" : "Nothing typed";
    }

    return ms > 0 ? `${digits(typed)} in ${hours(ms)}` : digits(typed);
}

/** Why a day didn't keep the streak by itself. */
export function whyNot(
    day: LoggedDay | undefined,
    key: DayKey,
    today: DayKey,
    frozen: boolean,
): string | null {
    if (frozen) {
        return "A freeze kept your streak";
    }

    if (!day || day.done || key === today) {
        return null;
    }

    return day.runs.some(({ goal }) => goal !== null)
        ? "Not far enough for your streak"
        : "Only a lesson or the day's goal keeps your streak";
}
