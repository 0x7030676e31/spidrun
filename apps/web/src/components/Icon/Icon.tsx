import { For, type JSX, Match, Switch } from "solid-js";

type Shape =
    | string
    | { circle: { cx: number; cy: number; r: number } }
    | { rect: { x: number; y: number; width: number; height: number; rx: number } }
    | { line: { x1: number; x2: number; y1: number; y2: number } };

// Shapes from Lucide 1.91 (ISC license), drawn on a 24-unit grid. A string is a path's d attribute.
const SHAPES = {
    "at-sign": [{ circle: { cx: 12, cy: 12, r: 4 } }, "M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"],
    back: ["m15 18-6-6 6-6"],
    backspace: [
        "M10 5a2 2 0 0 0-1.344.519l-6.328 5.74a1 1 0 0 0 0 1.481l6.328 5.741A2 2 0 0 0 10 19h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z",
        "m12 9 6 6",
        "m18 9-6 6",
    ],
    "book-open": [
        "M12 5v16",
        "M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z",
    ],
    "chevron-down": ["m6 9 6 6 6-6"],
    "calendar-check": [
        "M8 2v3",
        "M16 2v3",
        { rect: { x: 3, y: 3, width: 18, height: 18, rx: 2 } },
        "M3 9h18",
        "m9 15 2 2 4-4",
    ],
    "chart-column": ["M3 3v16a2 2 0 0 0 2 2h16", "M18 17V9", "M13 17V5", "M8 17v-3"],
    check: ["M20 6 9 17l-5-5"],
    coins: [
        { circle: { cx: 8, cy: 8, r: 6 } },
        "M18.09 10.37A6 6 0 1 1 10.34 18",
        "M7 6h1v4",
        "m16.71 13.88.7.71-2.82 2.82",
    ],
    dumbbell: [
        "M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z",
        "m2.5 21.5 1.4-1.4",
        "m20.1 3.9 1.4-1.4",
        "M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z",
        "m9.6 14.4 4.8-4.8",
    ],
    flag: [
        "M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528",
    ],
    flame: [
        "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z",
    ],
    forward: ["m9 18 6-6-6-6"],
    github: [
        "M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 3.5c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4",
        "M9 18c-4.51 2-5-2-7-2",
    ],
    gift: [
        { rect: { x: 3, y: 8, width: 18, height: 4, rx: 1 } },
        "M12 8v13",
        "M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7",
        "M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5",
    ],
    "graduation-cap": [
        "M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z",
        "M22 10v6",
        "M6 12.5V16a6 3 0 0 0 12 0v-3.5",
    ],
    heart: [
        "M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5",
    ],
    home: [
        "M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8",
        "M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
    ],
    lock: [{ rect: { x: 3, y: 11, width: 18, height: 11, rx: 2 } }, "M7 11V7a5 5 0 0 1 10 0v4"],
    map: [
        "M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z",
        "M15 5.764v15",
        "M9 3.236v15",
    ],
    play: ["M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"],
    "rotate-ccw": ["M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", "M3 3v5h5"],
    settings: [
        "M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915",
        { circle: { cx: 12, cy: 12, r: 3 } },
    ],
    shuffle: [
        "m18 14 4 4-4 4",
        "m18 2 4 4-4 4",
        "M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22",
        "M2 6h1.972a4 4 0 0 1 3.6 2.2",
        "M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45",
    ],
    snowflake: [
        "m10 20-1.25-2.5L6 18",
        "M10 4 8.75 6.5 6 6",
        "m14 20 1.25-2.5L18 18",
        "m14 4 1.25 2.5L18 6",
        "m17 21-3-6h-4",
        "m17 3-3 6 1.5 3",
        "M2 12h6.5L10 9",
        "m20 10-1.5 2 1.5 2",
        "M22 12h-6.5L14 15",
        "m4 10 1.5 2L4 14",
        "m7 21 3-6-1.5-3",
        "m7 3 3 6h4",
    ],
    smartphone: [{ rect: { x: 5, y: 2, width: 14, height: 20, rx: 2 } }, "M12 18h.01"],
    tag: [
        "M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z",
        { circle: { cx: 7.5, cy: 7.5, r: 0.5 } },
    ],
    target: [
        { circle: { cx: 12, cy: 12, r: 10 } },
        { circle: { cx: 12, cy: 12, r: 6 } },
        { circle: { cx: 12, cy: 12, r: 2 } },
    ],
    timer: [
        { line: { x1: 10, x2: 14, y1: 2, y2: 2 } },
        { line: { x1: 12, x2: 15, y1: 14, y2: 11 } },
        { circle: { cx: 12, cy: 14, r: 8 } },
    ],
    trophy: [
        "M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2",
        "M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2",
        "M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3",
        "M4 22h16",
        "M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z",
        "M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3",
    ],
    user: ["M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2", { circle: { cx: 12, cy: 7, r: 4 } }],
    x: ["M18 6 6 18", "m6 6 12 12"],
    zap: [
        "M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z",
    ],
} satisfies Record<string, Shape[]>;

export type IconName = keyof typeof SHAPES;

export const ICON_NAMES = Object.keys(SHAPES) as readonly IconName[];

interface IconProps {
    name: IconName;
    size?: number;
    stroke?: number;
    fill?: boolean;
}

function ShapeElement(p: { shape: Shape }): JSX.Element {
    const s = p.shape;

    return (
        <Switch>
            <Match when={typeof s === "string" && s}>{(d) => <path d={d()} />}</Match>
            <Match when={typeof s !== "string" && "circle" in s && s.circle}>
                {(c) => <circle {...c()} />}
            </Match>
            <Match when={typeof s !== "string" && "rect" in s && s.rect}>{(r) => <rect {...r()} />}</Match>
            <Match when={typeof s !== "string" && "line" in s && s.line}>{(l) => <line {...l()} />}</Match>
        </Switch>
    );
}

/** Decorative: hidden from assistive tech, so the control around it carries the label. */
export default function Icon(p: IconProps): JSX.Element {
    return (
        <svg
            width={p.size ?? 20}
            height={p.size ?? 20}
            viewBox="0 0 24 24"
            fill={p.fill === true ? "currentColor" : "none"}
            stroke="currentColor"
            stroke-width={p.stroke ?? 2}
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            data-icon={p.name}
        >
            <For each={SHAPES[p.name] as Shape[]}>{(shape) => <ShapeElement shape={shape} />}</For>
        </svg>
    );
}
