import { area } from "../shapes";

type Point = readonly [x: number, y: number];

/** Rho's left side from his feet up, as his body is drawn. The other side mirrors it. */
const SIDE: readonly (readonly [Point, Point, Point, Point])[] = [
    [
        [35, 99],
        [20, 92],
        [13, 74],
        [18, 55],
    ],
    [
        [18, 55],
        [22, 37],
        [39, 26],
        [60, 26],
    ],
];

/** Where his left side is at a height from 26 to 99, so that what goes around him ends right there. */
function sideAt(height: number): number {
    const [from, by, to, end] = SIDE[height > 55 ? 0 : 1] ?? [];

    if (!from || !by || !to || !end) {
        throw new Error("no side there");
    }

    const at = (k: number, axis: 0 | 1): number =>
        (1 - k) ** 3 * from[axis] +
        3 * k * (1 - k) ** 2 * by[axis] +
        3 * k ** 2 * (1 - k) * to[axis] +
        k ** 3 * end[axis];
    let [low, high] = [0, 1];

    // It only ever goes up.
    for (let i = 0; i < 20; i++) {
        const middle = (low + high) / 2;
        [low, high] = at(middle, 1) > height ? [middle, high] : [low, middle];
    }

    return at(low, 0);
}

const at = (y: number, isRight: boolean): string =>
    `${(isRight ? 120 - sideAt(y) : sideAt(y)).toFixed(2)} ${y.toFixed(2)}`;

/** Down his side between two heights, or up when they are the other way around. */
const along = (from: number, to: number, isRight: boolean): string =>
    [0, 0.25, 0.5, 0.75, 1].map((k) => at(from + (to - from) * k, isRight)).join("L");

/** Goes around him in front, from one side to the other: `ends` high at his sides and `middle` in front. */
export const around = (ends: number, middle: number, thick: number, color: string): string =>
    area(
        `M${at(ends, false)}Q60 ${2 * middle - ends} ${along(ends, ends + thick, true)}` +
            `Q60 ${2 * (middle + thick) - ends - thick} ${along(ends + thick, ends, false)}Z`,
        color,
    );

/** A cloth folded to a triangle, with its longest side around him. */
export const kerchief = (ends: number, middle: number, tip: number, color: string): string =>
    area(
        `M${at(ends, false)}Q60 ${2 * middle - ends} ${along(ends, ends + 5, true)}L60 ${tip}L${along(ends + 5, ends, false)}Z`,
        color,
    );

/** From a point on his face back to the side that is closer, unless told otherwise. */
export const strap = (
    x: number,
    y: number,
    ends: number,
    width: number,
    color: string,
    isRight = x > 60,
): string => {
    const half = width / 2;

    return area(`M${x} ${y - half}L${along(ends - half, ends + half, isRight)}L${x} ${y + half}Z`, color);
};
