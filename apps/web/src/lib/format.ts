const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A day key (YYYY-MM-DD) as "13 Dec". */
export function formatDay(day: string): string {
    const [, month, date] = day.split("-").map(Number);

    return `${date ?? ""} ${MONTHS[(month ?? 1) - 1] ?? ""}`;
}

export function formatClock(ms: number): string {
    const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
    const seconds = String(totalSeconds % 60).padStart(2, "0");

    return `${Math.floor(totalSeconds / 60)}:${seconds}`;
}

export function formatDelta(ms: number): string {
    return `${ms > 0 ? "+" : ms < 0 ? "-" : ""}${(Math.abs(ms) / 1000).toFixed(1)}s`;
}

/** Practice time as "45 min", "3 h" or "3 h 20 min"; minutes round down. */
export function formatDuration(ms: number): string {
    const minutes = Math.floor(Math.max(0, ms) / 60_000);
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;

    if (hours === 0) {
        return `${rest} min`;
    }

    return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export const MONTH_NAMES = [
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

/** A month key (YYYY-MM) as "December 2026". */
export function formatMonth(month: string): string {
    const [year, index] = month.split("-").map(Number);

    return `${MONTH_NAMES[(index ?? 1) - 1] ?? ""} ${year ?? ""}`;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** A day key (YYYY-MM-DD) as "Thursday 10 December". */
export function formatLongDay(day: string): string {
    const [year, month, date] = day.split("-").map(Number) as [number, number, number];
    const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, date)).getUTCDay()] ?? "";

    return `${weekday} ${date} ${MONTH_NAMES[month - 1] ?? ""}`;
}
