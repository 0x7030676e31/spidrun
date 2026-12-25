export function count(n: number): string {
    return n.toLocaleString("en-US");
}

/** "0:42", "12:05" or "1:02:05". */
export function duration(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const pad = (n: number): string => String(n).padStart(2, "0");

    return minutes < 60
        ? `${minutes}:${pad(seconds % 60)}`
        : `${Math.floor(minutes / 60)}:${pad(minutes % 60)}:${pad(seconds % 60)}`;
}

/** "100%" or "98.4%", never rounded up to all of it. */
export function percent(share: number): string {
    return share === 100 ? "100%" : `${(Math.floor(share * 10) / 10).toFixed(1)}%`;
}

/** Digits per second with one decimal. */
export function pace(digits: number, ms: number): string {
    return ((1000 * digits) / Math.max(1, ms)).toFixed(1);
}

/** "18:30" the way this phone writes the time. */
export function clockTime(time: string): string {
    return new Date(`2000-01-01T${time}`).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
