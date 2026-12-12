import { For, type JSX } from "solid-js";

// Paths from Lucide (ISC license), drawn on a 24-unit grid.
const PATHS = {
    back: ["m15 18-6-6 6-6"],
    backspace: [
        "M10 5a2 2 0 0 0-1.344.519l-6.328 5.74a1 1 0 0 0 0 1.481l6.328 5.741A2 2 0 0 0 10 19h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z",
        "m12 9 6 6",
        "m18 9-6 6",
    ],
    check: ["M20 6 9 17l-5-5"],
    flame: [
        "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z",
    ],
} as const;

export type IconName = keyof typeof PATHS;

interface IconProps {
    name: IconName;
    size?: number;
    stroke?: number;
}

/** Decorative: hidden from assistive tech, so the control around it carries the label. */
export default function Icon(p: IconProps): JSX.Element {
    return (
        <svg
            width={p.size ?? 20}
            height={p.size ?? 20}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width={p.stroke ?? 2}
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <For each={PATHS[p.name]}>{(d) => <path d={d} />}</For>
        </svg>
    );
}
