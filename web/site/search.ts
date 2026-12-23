/** A match with a few digits on both sides. */
export function around(pi: string, position: number, length: number, more = 5): [string, string, string] {
    const start = position - 1;

    return [
        pi.slice(Math.max(0, start - more), start),
        pi.slice(start, start + length),
        pi.slice(start + length, start + length + more),
    ];
}
