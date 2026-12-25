import { PIE } from "@spidrun/core";

import { area, line } from "./shapes";

/** Goes inside `<svg viewBox="-100 -54 200 122">`. */
export const PIE_BOX = "-100 -54 200 122";

/** Seen from above at a slant, so its circles are this much lower than they are wide. */
const SLANT = 0.52;
const RIM = 88;
/** Where the crust's edge ends and the lid begins. */
const LID = 71;
/** From the lid down to the tin. */
const DEEP = 12;
const CRIMPS = 5;

const CRUST = { face: "#f0b45f", light: "#ffd48e", shade: "#c67f34", dark: "#a8642a" };
const CHERRY = { face: "#d3304c", light: "#f2637a", shade: "#9c1c37" };
const TIN = { face: "#a9b8c2", light: "#d5dfe5", shade: "#73848f", inside: "#5c6c77", floor: "#7f909b" };

type Point = readonly [x: number, y: number];

const at = (angle: number, radius: number, down = 0): Point => [
    radius * Math.cos(angle),
    radius * Math.sin(angle) * SLANT + down,
];
const path = (points: readonly Point[]): string =>
    `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
const arc = (from: number, to: number, radius: (k: number) => number, down = 0, steps = 30): Point[] =>
    Array.from({ length: steps + 1 }, (_, i) =>
        at(from + ((to - from) * i) / steps, radius(i / steps), down),
    );

/** The crust's edge is pressed in between the crimps. */
const crimped = (k: number): number => RIM - 3.2 + 3.2 * Math.abs(Math.sin(Math.PI * CRIMPS * k));

const oval = (radius: number, down: number, fill: string): string =>
    `<ellipse cy="${down}" rx="${radius}" ry="${(radius * SLANT).toFixed(1)}" fill="${fill}"/>`;

/** The empty tin. The slices go into it and hide most of it. */
export const TIN_ART = [
    `<ellipse cy="28" rx="82" ry="36" fill="rgb(17 23 27 / 30%)"/>`,
    area("M-87 5A87 45.2 0 0 0 87 5L74 25A74 36 0 0 1 -74 25Z", TIN.shade),
    area("M-87 5A87 45.2 0 0 0 87 5L84.4 9A85 45 0 0 1 -84.4 9Z", TIN.inside),
    oval(87, 5, TIN.face),
    oval(87, 3.4, TIN.light),
    oval(80, 4.6, TIN.inside),
    oval(72, 11, TIN.floor),
    // A few crumbs on its floor.
    [
        [-31, 20, 2.6],
        [-8, 32, 2],
        [22, 14, 2.3],
        [38, 25, 2.8],
        [4, 3, 1.8],
        [-44, 4, 2],
        [47, 5, 1.7],
    ]
        .map(
            ([x, y, r]) =>
                `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${(r ?? 0) * 0.7}" fill="${CRUST.face}"/>`,
        )
        .join(""),
].join("");

/** The sign cut into the lid: the filling shows in it. */
const SIGN = `<g transform="scale(1 ${SLANT})">${line("M-34 -21Q-27 -29 -14 -28H34M-13 -27Q-13 8 -25 30M14 -27V16Q14 31 28 27", 15.5, CRUST.shade)}${line("M-34 -21Q-27 -29 -14 -28H34M-13 -27Q-13 8 -25 30M14 -27V16Q14 31 28 27", 11, CHERRY.shade)}<g transform="translate(0 3)">${line("M-32 -21Q-27 -27 -14 -26H33M-13 -25Q-13 8 -24 28M14 -25V15Q14 28 26 26", 6.5, CHERRY.face)}</g></g>`;

const middleOf = (slice: number): number => ((slice + 0.5) / PIE.slices) * 2 * Math.PI + Math.PI / 2;

/** One slice where it lies in the tin. The first one is eaten first. */
function sliceArt(slice: number): string {
    const from = (slice / PIE.slices) * 2 * Math.PI + Math.PI / 2;
    const to = from + (2 * Math.PI) / PIE.slices;
    const id = `pie-slice-${slice}`;
    const top = path([[0, 0], ...arc(from, to, crimped)]);
    const cut = (angle: number, fill: string): string =>
        area(path([[0, 0], at(angle, RIM - 5), at(angle, LID - 5, DEEP), [0, DEEP]]), fill) +
        // The lid is thin.
        area(path([[0, 0], at(angle, RIM - 4), at(angle, RIM - 6, 5), [0, 4]]), CRUST.light);
    const crimps = Array.from({ length: CRIMPS }, (_, i) => {
        const angle = from + ((to - from) * i) / CRIMPS;

        return i === 0 ? "" : path([at(angle, RIM - 3), at(angle, LID + 4)]);
    }).join("");

    return [
        `<clipPath id="${id}"><path d="${top}"/></clipPath>`,
        cut(from, CHERRY.shade),
        cut(to, CHERRY.face),
        // The edge hangs over the tin a little.
        area(path([...arc(from, to, crimped, 5), ...arc(to, from, (k) => crimped(1 - k))]), CRUST.dark),
        area(top, CRUST.face),
        line(crimps, 2.4, CRUST.shade),
        area(path([[0, 0], ...arc(from, to, () => LID)]), CRUST.light),
        area(path([[0, 0], ...arc(from, to, () => LID, 1.6)]), CRUST.face),
        `<g clip-path="url(#${id})">${SIGN}</g>`,
        line(
            `M0 0L${at(from, LID)
                .map((n) => n.toFixed(1))
                .join(" ")}`,
            1.2,
            CRUST.shade,
        ),
    ].join("");
}

/** The slices from the back to the front, as they have to be drawn. */
export const SLICES: readonly { slice: number; art: string }[] = Array.from(
    { length: PIE.slices },
    (_, slice) => slice,
)
    .sort((a, b) => Math.sin(middleOf(a)) - Math.sin(middleOf(b)))
    .map((slice) => ({ slice, art: sliceArt(slice) }));
