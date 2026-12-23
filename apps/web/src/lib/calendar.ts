import { addDays, type DayKey, daysBetween } from "@spidrun/core";

/** "2026-12" */
export type MonthKey = string;

export const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
] as const;

export const WEEKDAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
] as const;

const A_MONDAY: DayKey = "2024-01-01";

/** From 0 for Monday to 6 for Sunday. */
export function weekdayOf(day: DayKey): number {
    return ((daysBetween(A_MONDAY, day) % 7) + 7) % 7;
}

export function weekdayName(day: DayKey): string {
    return WEEKDAYS[weekdayOf(day)] ?? "";
}

/** The seven days of the week a day is in, from Monday. */
export function weekOf(day: DayKey): DayKey[] {
    const monday = addDays(day, -weekdayOf(day));

    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function dateOf(day: DayKey): number {
    return Number(day.slice(8));
}

export function monthOf(day: DayKey): MonthKey {
    return day.slice(0, 7);
}

export function yearOf(key: MonthKey | DayKey): number {
    return Number(key.slice(0, 4));
}

export function monthName(key: MonthKey | DayKey): string {
    return MONTHS[Number(key.slice(5, 7)) - 1] ?? "";
}

export function addMonths(month: MonthKey, n: number): MonthKey {
    const months = yearOf(month) * 12 + Number(month.slice(5)) - 1 + n;

    return `${Math.floor(months / 12)}-${String((months % 12) + 1).padStart(2, "0")}`;
}

export function daysOf(month: MonthKey): DayKey[] {
    const first = `${month}-01`;

    return Array.from({ length: daysBetween(first, `${addMonths(month, 1)}-01`) }, (_, i) =>
        addDays(first, i),
    );
}

/** "3 Dec" */
export function shortDate(day: DayKey): string {
    return `${dateOf(day)} ${monthName(day).slice(0, 3)}`;
}
