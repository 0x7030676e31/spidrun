/** Top to bottom. */
type Shade = readonly [top: string, foot: string];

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
    icon: readonly [outer: string, core: string];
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

/** The longer the streak, the hotter it burns: orange, red-hot, gold, blue, then violet. */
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
            ["#ffe04a", "#f7bd00"],
            ["#fff08a", "#ffd92e"],
            ["#fffbe0", "#ffffff"],
        ],
        ink: "#f2b900",
        edge: "#b88600",
        glow: "255 220 60",
        sparks: ["#fffbe0", "#fff08a", "#ffd92e"],
        icon: ["#ffcf0a", "#fffbe0"],
    },
    {
        from: 100,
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
        from: 365,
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
];

export function heatOf(streak: number): Heat {
    return HEATS.filter(({ from }) => streak >= from).at(-1) ?? FIRST;
}
