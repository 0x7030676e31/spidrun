/** A stretch of digits, both ends included. */
export type Span = readonly [from: number, to: number];

export function sizeOf([from, to]: Span): number {
    return to - from + 1;
}

export function covers([from, to]: Span, inner: Span): boolean {
    return from <= inner[0] && inner[1] <= to;
}

/** What is left of `span` once every one of `cuts` is taken out. */
export function without(span: Span, cuts: readonly Span[]): Span[] {
    let left: Span[] = [span];

    for (const [from, to] of cuts) {
        left = left.flatMap(([a, b]): Span[] => {
            if (to < a || from > b) {
                return [[a, b]];
            }

            const pieces: Span[] = [
                [a, from - 1],
                [to + 1, b],
            ];

            return pieces.filter((piece) => sizeOf(piece) > 0);
        });
    }

    return left;
}

/** How many digits these cover together, each counted once. */
export function sizeOfAll(spans: readonly Span[]): number {
    let size = 0;
    let end = 0;

    for (const [from, to] of [...spans].sort((a, b) => a[0] - b[0])) {
        size += Math.max(0, to - Math.max(from - 1, end));
        end = Math.max(end, to);
    }

    return size;
}
