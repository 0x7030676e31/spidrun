const MAX_DIGITS = 100;

/** Whole groups that fit the width left for digits; each group is followed by a 1ch gap. */
export function digitsPerRow(widthPx: number, charPx: number, group: number): number {
    const groups = Math.max(1, Math.floor(widthPx / charPx / (group + 1)));

    return Math.min(MAX_DIGITS, groups * group);
}
