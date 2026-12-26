export type Point = readonly [x: number, y: number];
/** The four control points of a curve. */
export type Bend = readonly [Point, Point, Point, Point];

const between = ([x1, y1]: Point, [x2, y2]: Point, share: number): Point => [
    x1 + (x2 - x1) * share,
    y1 + (y2 - y1) * share,
];

/** The first `share` of a bend. */
export function cut([a, b, c, d]: Bend, share: number): Bend {
    const [ab, bc, cd] = [between(a, b, share), between(b, c, share), between(c, d, share)];
    const [abc, bcd] = [between(ab, bc, share), between(bc, cd, share)];

    return [a, ab, abc, between(abc, bcd, share)];
}

/** SVG path data. */
export const draw = (bends: readonly Bend[]): string =>
    bends.map(([a, b, c, d]) => `M${a}C${b} ${c} ${d}`).join("");

/** One smooth way through all of the points. */
export function through(points: readonly Point[]): Bend[] {
    const lean = (i: number): Point => {
        const [[x1, y1], [x2, y2]] = [
            points[i - 1] ?? points[i] ?? [0, 0],
            points[i + 1] ?? points[i] ?? [0, 0],
        ];

        return [(x2 - x1) / 6, (y2 - y1) / 6];
    };

    return points.slice(1).map((to, i): Bend => {
        const from = points[i] ?? to;
        const [[outX, outY], [inX, inY]] = [lean(i), lean(i + 1)];

        return [from, [from[0] + outX, from[1] + outY], [to[0] - inX, to[1] - inY], to];
    });
}
