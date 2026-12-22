/** Everywhere `digits` occurs in `pi`, overlaps included: positions of the first digit, 1-indexed after the decimal point. */
export function findDigits(pi: string, digits: string): number[] {
    const positions: number[] = [];

    if (digits !== "") {
        for (let at = pi.indexOf(digits); at !== -1; at = pi.indexOf(digits, at + 1)) {
            positions.push(at + 1);
        }
    }

    return positions;
}

/** A match with a few digits on both sides. */
export function around(pi: string, position: number, length: number, more = 5): [string, string, string] {
    const start = position - 1;

    return [
        pi.slice(Math.max(0, start - more), start),
        pi.slice(start, start + length),
        pi.slice(start + length, start + length + more),
    ];
}
