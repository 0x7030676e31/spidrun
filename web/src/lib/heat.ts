/** Colors from its top to its foot, evenly spread. */
type Shade = readonly string[];

/** The two parts of the small flame. */
export type FlameColors = readonly [outer: string | Shade, core: string];

/** What a flame looks like. */
export interface Heat {
    /** The streak it burns from. */
    from: number;
    /** The outer flame, the middle one and the core. */
    paint: readonly [Shade, Shade, Shade];
    /** For the count and the week next to it. */
    ink: string;
    edge: string;
    glow: string;
    sparks: readonly [string, string, string];
    icon: FlameColors;
}

const FIRST: Heat = {
    from: 1,
    paint: [
        ["#ff9422", "#ff6f0f"],
        ["#ffb13a", "#ff8f1a"],
        ["#ffd84a", "#fff0a0"],
    ],
    ink: "#ff9600",
    edge: "#e46b00",
    glow: "255 150 30",
    sparks: ["#ffd84a", "#ff9a1f", "#ff6a13"],
    icon: ["#ff8a00", "#ffd43b"],
};

/** Round the color wheel one way, so no two look alike: orange, red, pink, violet, blue, and at last all of them. */
const HEATS: readonly Heat[] = [
    FIRST,
    {
        from: 7,
        paint: [
            ["#ff3d3d", "#cf1020"],
            ["#ff6a4a", "#f5302c"],
            ["#ffb25a", "#ffe0a0"],
        ],
        ink: "#ff3b3b",
        edge: "#b50f1c",
        glow: "255 55 55",
        sparks: ["#ffb25a", "#ff6a4a", "#ff3b3b"],
        icon: ["#f5302c", "#ffa65a"],
    },
    {
        from: 30,
        paint: [
            ["#ff6ab6", "#e0247f"],
            ["#ff9ed1", "#ff52a4"],
            ["#ffe3f1", "#ffffff"],
        ],
        ink: "#ff4fa3",
        edge: "#b81a6c",
        glow: "255 80 165",
        sparks: ["#ffe3f1", "#ff9ed1", "#ff6ab6"],
        icon: ["#ff3f9b", "#ffd0e6"],
    },
    {
        from: 100,
        paint: [
            ["#b870ff", "#7436ee"],
            ["#e28cff", "#a95cff"],
            ["#ffe8ff", "#ffffff"],
        ],
        ink: "#a560ff",
        edge: "#7330d4",
        glow: "170 100 255",
        sparks: ["#ffe8ff", "#e28cff", "#b870ff"],
        icon: ["#a560ff", "#f0c8ff"],
    },
    {
        from: 365,
        paint: [
            ["#45b8ff", "#1773ea"],
            ["#85d6ff", "#3c9dff"],
            ["#e8f8ff", "#ffffff"],
        ],
        ink: "#1cb0f6",
        edge: "#0f78c2",
        glow: "60 170 255",
        sparks: ["#e8f8ff", "#85d6ff", "#45b8ff"],
        icon: ["#1cb0f6", "#bfeaff"],
    },
    {
        from: 1000,
        paint: [
            ["#ffa02e", "#ff4a7d", "#a560ff", "#1ca4f6"],
            ["#ffcf85", "#ff94bd", "#c9a0ff", "#7fd4ff"],
            ["#ffffff", "#ffffff"],
        ],
        ink: "#d75cf4",
        edge: "#8a3fd1",
        glow: "214 110 255",
        sparks: ["#ffb84a", "#ff6fa8", "#6fc8ff"],
        icon: [["#ff9a2e", "#ff4a8d", "#a560ff", "#1cb0f6"], "#ffffff"],
    },
];

export function heatOf(streak: number): Heat {
    return HEATS.filter(({ from }) => streak >= from).at(-1) ?? FIRST;
}
