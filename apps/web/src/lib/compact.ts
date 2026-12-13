const UNITS = [
    { size: 1_000_000, suffix: "M" },
    { size: 1_000, suffix: "k" },
] as const;
const WHOLE_BELOW = 10_000;

/** A count for a tight spot: whole below 10,000, then at most five characters ("12.3k", "100k", "1.2M"). */
export function compactCount(n: number): string {
    if (n < WHOLE_BELOW) {
        return String(n);
    }

    const unit = UNITS.find((u) => n >= u.size * 0.99995) ?? UNITS[1];
    const value = n / unit.size;
    const text = value >= 99.95 ? String(Math.round(value)) : value.toFixed(1).replace(/\.0$/, "");

    return `${text}${unit.suffix}`;
}
