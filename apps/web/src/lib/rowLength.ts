const LABEL_CH = 6;
const MAX_DIGITS = 100;

/** Whole groups that fit a row after its label gutter; each group is followed by a 1ch gap. */
export function digitsPerRow(widthPx: number, charPx: number, group: number): number {
    const groups = Math.max(1, Math.floor((widthPx / charPx - LABEL_CH) / (group + 1)));

    return Math.min(MAX_DIGITS, groups * group);
}
