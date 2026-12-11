export function formatClock(ms: number): string {
    const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
    const seconds = String(totalSeconds % 60).padStart(2, "0");

    return `${Math.floor(totalSeconds / 60)}:${seconds}`;
}

export function formatDelta(ms: number): string {
    return `${ms > 0 ? "+" : ms < 0 ? "-" : ""}${(Math.abs(ms) / 1000).toFixed(1)}s`;
}
