import type { Badge } from "@spidrun/core";

// The same paths, palettes and engraving measurements are generated into Kotlin.
export const BANDS = [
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

export const ENGRAVING = { ink: "#17233b", lip: "#f5f8ff", maxSize: 26, width: 65, depth: 0.8 } as const;

export const CUT_POINTS = [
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

export const GEM_FINISHES = ["plain", "cut", "crown", "opal"] as const;
export type GemFinish = (typeof GEM_FINISHES)[number];

const PAINTS = ["edge", "rim", "rimLight", "rimCool", "rimBlue", "face", "light", "shade", "center"] as const;
type Paint = (typeof PAINTS)[number];
type Point = readonly [number, number];

interface Layer {
    path: string;
    paint: Paint;
}

export function gemFinish(cut: number, opal: boolean): GemFinish {
    return opal ? "opal" : cut >= 7 ? "crown" : cut >= 4 ? "cut" : "plain";
}

function polygon(points: readonly Point[]): string {
    return `M${points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join("L")}Z`;
}

function inset(points: readonly Point[], scale: number, yOffset = 0): Point[] {
    return points.map(([x, y]) => [32 + (x - 32) * scale, 32 + (y - 32) * scale + yOffset]);
}

const SHINE_COVERAGE = [0, 0.12, 0.16, 0.24, 0.3, 0.43, 0.54, 0.62, 0.74, 0.85] as const;

export function gemGeometry(cut: number, opal: boolean): Layer[] {
    const source = (CUT_POINTS[cut] ?? CUT_POINTS[0]).split(" ").map((point): Point => {
        const [x = "0", y = "0"] = point.split(",");

        return [Number(x) * 0.64, Number(y) * 0.64];
    });
    const rimScale = opal ? 0.965 : 0.91 + Math.min(cut, 9) * 0.0045;
    const rim = inset(source, rimScale, -1.1);
    // Extend the shine outward, with a dark bevel separating it from the face.
    const shineInside = inset(source, opal ? 0.899 : 0.875, -1.1);
    const coverage = opal ? 1 : (SHINE_COVERAGE[cut] ?? SHINE_COVERAGE[9]);
    const shine = new Set(
        rim
            .map((point, i) => ({ i, height: point[1] + (rim[(i + 1) % rim.length]?.[1] ?? point[1]) }))
            .sort((a, b) => a.height - b.height)
            .slice(0, Math.ceil(rim.length * coverage))
            .map(({ i }) => i),
    );
    const face = inset(source, opal ? 0.875 : 0.86, -1.1);
    const center = inset(source, 0.71);
    const layers: Layer[] = [
        { path: polygon(inset(source, rimScale, opal ? 1.1 : 1.65)), paint: "edge" },
        { path: polygon(rim), paint: "rim" },
        { path: polygon(face), paint: "face" },
    ];

    for (let i = 0; i < rim.length; i++) {
        const j = (i + 1) % rim.length;
        const a = rim[i];
        const b = rim[j];
        const c = face[i];
        const d = face[j];
        const e = center[i];
        const f = center[j];

        if (
            a === undefined ||
            b === undefined ||
            c === undefined ||
            d === undefined ||
            e === undefined ||
            f === undefined
        ) {
            continue;
        }

        const innerA = shineInside[i];
        const innerB = shineInside[j];

        if (shine.has(i) && innerA !== undefined && innerB !== undefined) {
            const high = (a[1] + b[1]) / 2 < 32;
            const paint = opal
                ? high
                    ? i % 2 === 0
                        ? "rimLight"
                        : "rimBlue"
                    : i % 3 === 0
                      ? "rimBlue"
                      : "rimCool"
                : high
                  ? "rimLight"
                  : "rimCool";

            layers.push({ path: polygon([a, b, innerB, innerA]), paint });
        }
        // Clockwise faces use a consistent light from above and the left.
        layers.push({ path: polygon([c, d, f, e]), paint: c[0] < d[0] || c[1] > d[1] ? "light" : "shade" });
    }

    layers.push({ path: polygon(center), paint: "center" });
    return layers;
}

function blend(from: string, to: string, t: number): string {
    const value = (color: string, i: number) => Number.parseInt(color.slice(i, i + 2), 16);

    return `#${[1, 3, 5]
        .map((i) =>
            Math.round(value(from, i) * (1 - t) + value(to, i) * t)
                .toString(16)
                .padStart(2, "0"),
        )
        .join("")}`;
}

export function gemColors(band: number, finish: GemFinish): Record<Paint, string> {
    const face = BANDS[band] ?? BANDS[0];
    const deep = "#263650";

    return {
        edge: blend(face, deep, finish === "plain" ? 0.48 : 0.72),
        rim: finish === "crown" ? "#aa8459" : finish === "opal" ? "#68578c" : blend(face, deep, 0.3),
        rimLight: finish === "plain" ? "#dcf6ff" : finish === "cut" ? "#ffe9b8" : "#fff2bb",
        rimCool: finish === "crown" ? "#f5be71" : finish === "cut" ? "#a4cfe4" : "#ba8cf0",
        rimBlue: "#7ce3ff",
        face,
        light: blend(face, "#ffffff", 0.3),
        shade: blend(face, deep, 0.2),
        center: blend(face, "#ffffff", 0.16),
    };
}

export function paintBadge(badge: Badge): { path: string; color: string }[] {
    const colors = gemColors(badge.band, gemFinish(badge.cut, badge.opal));

    return gemGeometry(badge.cut, badge.opal).map(({ path, paint }) => ({ path, color: colors[paint] }));
}
