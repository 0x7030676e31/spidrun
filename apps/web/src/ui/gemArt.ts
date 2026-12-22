import type { Gem } from "@spidrun/core";

/** The number cut into it, in the gem's own 64 by 64. */
export const ENGRAVING = { ink: "#17233b", lip: "#f5f8ff", maxSize: 26, width: 65, depth: 0.8 } as const;

const COLORS = [
    "#b2c3cb",
    "#6ccee9",
    "#80a5ff",
    "#a897ff",
    "#d48ff3",
    "#f686b3",
    "#ff9288",
    "#ffb66c",
    "#f2da75",
    "#c2e978",
] as const;

/** The outline of each shape, in percent. */
const CUTS = [
    "26,9 74,9 92,27 92,73 74,91 26,91 8,73 8,27",
    "16,11 84,11 94,28 83,70 50,95 17,70 6,28",
    "50,4 89,25 89,74 50,96 11,74 11,25",
    "30,5 70,5 95,30 95,70 70,95 30,95 5,70 5,30",
    "50,2 93,32 81,75 50,98 19,75 7,32",
    "27,12 50,2 73,12 97,39 85,78 50,98 15,78 3,39",
    "50,2 69,19 92,20 91,42 100,61 81,75 69,94 50,86 31,94 19,75 0,61 9,42 8,20 31,19",
    "16,10 32,18 50,1 68,18 84,10 95,38 91,69 72,88 50,97 28,88 9,69 5,38",
    "25,7 75,7 92,22 86,37 100,51 84,66 75,88 50,98 25,88 16,66 0,51 14,37 8,22",
    "50,1 66,13 83,11 89,30 99,44 94,67 78,79 67,93 50,98 33,93 22,79 6,67 1,44 11,30 17,11 34,13",
    "50,0 64,15 84,10 89,27 98,43 90,56 94,73 77,79 66,93 50,100 34,93 23,79 6,73 10,56 2,43 11,27 16,10 36,15",
] as const;

/** How much of the rim shines, for each shape. */
const SHINE = [0, 0.12, 0.16, 0.24, 0.3, 0.43, 0.54, 0.62, 0.74, 0.85, 1] as const;
const DEEP = "#263650";
const SIZE = 64;
const MIDDLE = SIZE / 2;

type Paint = "edge" | "rim" | "rimLight" | "rimCool" | "rimBlue" | "face" | "light" | "shade" | "center";
type Finish = "plain" | "cut" | "crown" | "opal";
type Point = readonly [x: number, y: number];

const finishOf = ({ cut, opal }: Gem): Finish =>
    opal ? "opal" : cut >= 7 ? "crown" : cut >= 4 ? "cut" : "plain";

const RIM: Record<Finish, Pick<Record<Paint, string>, "rimLight" | "rimCool">> = {
    plain: { rimLight: "#dcf6ff", rimCool: "#ba8cf0" },
    cut: { rimLight: "#ffe9b8", rimCool: "#a4cfe4" },
    crown: { rimLight: "#fff2bb", rimCool: "#f5be71" },
    opal: { rimLight: "#fff2bb", rimCool: "#ba8cf0" },
};

function blend(from: string, to: string, share: number): string {
    const value = (color: string, i: number): number => Number.parseInt(color.slice(i, i + 2), 16);

    return `#${[1, 3, 5]
        .map((i) =>
            Math.round(value(from, i) * (1 - share) + value(to, i) * share)
                .toString(16)
                .padStart(2, "0"),
        )
        .join("")}`;
}

/** The color a gem is known by. */
export function gemColor({ color }: Gem): string {
    return COLORS[color] ?? COLORS[0];
}

function paints(gem: Gem): Record<Paint, string> {
    const face = gemColor(gem);
    const finish = finishOf(gem);

    return {
        ...RIM[finish],
        edge: blend(face, DEEP, finish === "plain" ? 0.48 : 0.72),
        rim: finish === "crown" ? "#aa8459" : finish === "opal" ? "#68578c" : blend(face, DEEP, 0.3),
        rimBlue: "#7ce3ff",
        face,
        light: blend(face, "#ffffff", 0.3),
        shade: blend(face, DEEP, 0.2),
        center: blend(face, "#ffffff", 0.16),
    };
}

function polygon(points: readonly Point[]): string {
    return `M${points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join("L")}Z`;
}

function inset(points: readonly Point[], scale: number, down = 0): Point[] {
    return points.map(([x, y]) => [MIDDLE + (x - MIDDLE) * scale, MIDDLE + (y - MIDDLE) * scale + down]);
}

/** The flat shapes a gem is made of, from the back to the front. */
export function gemLayers(gem: Gem): { path: string; color: string }[] {
    const { cut, opal } = gem;
    const color = paints(gem);
    const outline = (CUTS[cut] ?? CUTS[0]).split(" ").map((point): Point => {
        const [x = 0, y = 0] = point.split(",").map(Number);

        return [(x * SIZE) / 100, (y * SIZE) / 100];
    });
    const rimScale = opal ? 0.965 : 0.91 + Math.min(cut, 9) * 0.0045;
    const rim = inset(outline, rimScale, -1.1);
    // A dark bevel stays between the shine and the face.
    const bevel = inset(outline, opal ? 0.899 : 0.875, -1.1);
    const face = inset(outline, opal ? 0.875 : 0.86, -1.1);
    const center = inset(outline, 0.71);

    const sides = rim.map((a, i) => {
        const j = (i + 1) % rim.length;
        const at = (points: readonly Point[], n: number): Point => points[n] ?? [MIDDLE, MIDDLE];
        const b = at(rim, j);

        return {
            i,
            height: a[1] + b[1],
            a,
            b,
            at: (points: readonly Point[]) => [at(points, i), at(points, j)] as const,
        };
    });
    const shining = new Set(
        [...sides]
            .sort((one, other) => one.height - other.height)
            .slice(0, Math.ceil(sides.length * (opal ? 1 : (SHINE[cut] ?? 1))))
            .map(({ i }) => i),
    );

    const shineOf = (i: number, isHigh: boolean): Paint => {
        if (!opal) {
            return isHigh ? "rimLight" : "rimCool";
        }

        return isHigh ? (i % 2 === 0 ? "rimLight" : "rimBlue") : i % 3 === 0 ? "rimBlue" : "rimCool";
    };

    return [
        { path: polygon(inset(outline, rimScale, opal ? 1.1 : 1.65)), color: color.edge },
        { path: polygon(rim), color: color.rim },
        { path: polygon(face), color: color.face },
        ...sides.flatMap(({ i, height, a, b, at }) => {
            const [c, d] = at(face);
            const [e, f] = at(center);
            const [g, h] = at(bevel);
            // Light falls from above and the left.
            const facet = {
                path: polygon([c, d, f, e]),
                color: c[0] < d[0] || c[1] > d[1] ? color.light : color.shade,
            };

            return shining.has(i)
                ? [{ path: polygon([a, b, h, g]), color: color[shineOf(i, height < SIZE)] }, facet]
                : [facet];
        }),
        { path: polygon(center), color: color.center },
    ];
}
