/** A local calendar date, "YYYY-MM-DD". */
export type DayKey = string;

function pad(n: number): string {
    return String(n).padStart(2, "0");
}

export function localDayKey(d: Date): DayKey {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The day a moment belongs to when the day ends at `rolloverHour` (0..4) instead of midnight. */
export function dayKeyFor(d: Date, rolloverHour: number): DayKey {
    const key = localDayKey(d);

    return d.getHours() < rolloverHour ? addDays(key, -1) : key;
}

/** Days from one to the other; below zero when `to` is the earlier one. */
export function daysBetween(from: DayKey, to: DayKey): number {
    return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** Calendar arithmetic on the key itself (in UTC), so DST changes never skip or repeat a day. */
export function addDays(key: DayKey, n: number): DayKey {
    const [y, m, d] = key.split("-").map(Number) as [number, number, number];
    const date = new Date(Date.UTC(y, m - 1, d + n));

    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}
