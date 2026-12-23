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
        ["#ff9a1f", "#ff6a13"],
        ["#ffb733", "#ff9518"],
        ["#ffd84a", "#fff0a0"],
    ],
    ink: "#ff9600",
    edge: "#e46b00",
    glow: "255 150 30",
    sparks: ["#ffd84a", "#ff9a1f", "#ff6a13"],
    icon: ["#ff9600", "#ffd43b"],
};

/** The longer the streak, the hotter it burns: orange, red-hot, gold, blue, then violet. */
const HEATS: readonly Heat[] = [
    FIRST,
    {
        from: 7,
        paint: [
            ["#ff5a3c", "#e3260c"],
            ["#ff8a2a", "#ff5418"],
            ["#ffd04a", "#fff0a0"],
        ],
        ink: "#ff4b2b",
        edge: "#c2270b",
        glow: "255 80 40",
        sparks: ["#ffd04a", "#ff8a2a", "#ff4b2b"],
        icon: ["#ff4b2b", "#ffb43b"],
    },
    {
        from: 30,
        paint: [
            ["#ffc21f", "#ff9800"],
            ["#ffdc4a", "#ffbd1f"],
            ["#fff6c4", "#ffffff"],
        ],
        ink: "#f5a400",
        edge: "#c97a00",
        glow: "255 200 40",
        sparks: ["#fff6c4", "#ffdc4a", "#ffb31f"],
        icon: ["#ffb000", "#fff1a8"],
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
