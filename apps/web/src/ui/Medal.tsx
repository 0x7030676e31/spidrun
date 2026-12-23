import type { MedalId } from "@spidrun/core";
import { Show } from "solid-js";

interface Paint {
    face: string;
    low: string;
    light: string;
    ribbon: "blue" | "violet" | "red";
    star?: boolean;
    wings?: boolean;
}

const PAINT: Record<MedalId, Paint> = {
    bronze: { face: "#ee995c", low: "#b76134", light: "#ffcb8b", ribbon: "blue" },
    silver: { face: "#c4d5e0", low: "#7995a6", light: "#eef9ff", ribbon: "blue" },
    gold: { face: "#ffc21a", low: "#cf8000", light: "#ffed95", ribbon: "blue" },
    emerald: { face: "#37d69c", low: "#0a9468", light: "#a6ffdb", ribbon: "blue", star: true },
    diamond: { face: "#58caff", low: "#218ed0", light: "#dafaff", ribbon: "blue", star: true },
    amethyst: {
        face: "#b685ff",
        low: "#7547c6",
        light: "#eedbff",
        ribbon: "violet",
        star: true,
        wings: true,
    },
    ruby: { face: "#ff657d", low: "#c03153", light: "#ffbec6", ribbon: "violet", star: true, wings: true },
    sapphire: {
        face: "#528afe",
        low: "#2d54bc",
        light: "#c2eaff",
        ribbon: "violet",
        star: true,
        wings: true,
    },
    crown: { face: "#ffca28", low: "#dc8305", light: "#fff5af", ribbon: "red", wings: true },
};

const RIBBON = {
    blue: ["#2378bd", "#56b2ff"],
    violet: ["#7047cf", "#a384fb"],
    red: ["#c73d57", "#ff6469"],
} as const;

export function Medal(props: { medal: MedalId }) {
    const paint = () => PAINT[props.medal];
    const isCrown = () => props.medal === "crown";

    return (
        <svg viewBox="0 0 72 76" aria-hidden="true">
            <path
                d="M24 39 14 65Q13 69 17 68L25 65 30 71Q33 74 34 69L40 45Z"
                fill={RIBBON[paint().ribbon][0]}
            />
            <path
                d="M48 39 58 65Q59 69 55 68L47 65 42 71Q39 74 38 69L32 45Z"
                fill={RIBBON[paint().ribbon][1]}
            />
            <g transform={isCrown() ? "translate(0 4)" : undefined}>
                <Show when={paint().wings}>
                    <path
                        d="M21 25 3 22Q0 22 2 28 4 33 11 34L5 34Q4 40 14 43L20 44ZM51 25 69 22Q72 22 70 28 68 33 61 34H67Q68 40 58 43L52 44Z"
                        fill={paint().light}
                    />
                </Show>
                <circle cx="36" cy="35" r="22" fill={paint().low} />
                <circle cx="36" cy="32" r="22" fill={paint().face} />
                <circle cx="36" cy="32" r="17.5" fill="none" stroke={paint().light} stroke-width="2.5" />
                <path
                    transform="translate(36 32)"
                    d="M-10-6Q-9-8-5-8H10M-5-7Q-5 5-8 8M5-7V4Q5 9 10 7"
                    fill="none"
                    stroke={paint().low}
                    stroke-width="4.7"
                    stroke-linecap="round"
                />
                <Show when={paint().star}>
                    <path
                        transform="translate(52 17) scale(.6)"
                        d="M-2-7Q0-12 2-7L4-3 9-2Q12-1 9 2L5 5 6 9Q6 12 3 10L0 8-4 10Q-7 12-6 8L-5 5-9 1Q-12-2-8-3L-4-3Z"
                        fill={paint().light}
                    />
                </Show>
            </g>
            <Show when={isCrown()}>
                <path
                    d="M24 12.8 21.2 3Q20.9 1.2 22.7 2.1L29.3 5.8 34.3.6Q36-1 37.7.6L42.7 5.8 49.3 2.1Q51.1 1.2 50.8 3L48 12.8Q36 8.8 24 12.8Z"
                    fill={paint().face}
                />
                <path
                    d="M23 9.5Q36 5.3 49 9.5L48 12.8Q36 8.8 24 12.8Z"
                    fill={paint().low}
                    stroke={paint().low}
                    stroke-width=".9"
                    stroke-linejoin="round"
                />
            </Show>
        </svg>
    );
}
