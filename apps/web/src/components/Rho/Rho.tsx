import type { LevelGain } from "@spidrun/core";
import { type JSX, Match, Show, Switch } from "solid-js";

export const RHO_MOODS = [
    "happy",
    "cheer",
    "proud",
    "oops",
    "thinking",
    "sleepy",
    "waving",
    "running",
] as const;

export type RhoMood = (typeof RHO_MOODS)[number];

interface RhoProps {
    mood: RhoMood;
    size: number;
}

/** Rho on a finish screen: cheering for a win or a level gained, else smiling. */
export function finishMood(win: boolean, gain: LevelGain): RhoMood {
    return win || gain.after.level > gain.before.level ? "cheer" : "happy";
}

const FUR = "#EDAE60";
const FUR_SHADE = "#D9944A";
const FACE = "#F8E1BC";
const PINK = "#F2B6A0";
const BAND = "#58CC02";
const BAND_SHADE = "#46A302";
const INK = "#11171b";
const LINE = { fill: "none", stroke: INK, "stroke-linecap": "round" } as const;

function Back(): JSX.Element {
    return (
        <>
            <circle cx="30" cy="36" r="12" fill={FUR_SHADE} />
            <circle cx="90" cy="36" r="12" fill={FUR_SHADE} />
            <circle cx="30" cy="37" r="6" fill={PINK} />
            <circle cx="90" cy="37" r="6" fill={PINK} />
            <path d="M95 52Q110 42 118 47Q108 52 96 58Z" fill={BAND_SHADE} />
            <path d="M95 55Q109 58 114 67Q103 64 96 59Z" fill={BAND} />
        </>
    );
}

function Body(): JSX.Element {
    return (
        <>
            <ellipse cx="60" cy="71" rx="40" ry="36" fill={FUR_SHADE} />
            <ellipse cx="60" cy="67" rx="39" ry="35" fill={FUR} />
            <ellipse cx="60" cy="81" rx="25" ry="19" fill={FACE} />
            <path d="M23 50Q60 34 97 50L96 59Q60 44 24 59Z" fill={BAND} />
            <path
                d="M54 44.5H66M57 44.5V50M63 44.5V50"
                fill="none"
                stroke="#fff"
                stroke-width="2.4"
                stroke-linecap="round"
            />
            <ellipse cx="35" cy="74" rx="6" ry="4" fill="#F29A8A" opacity="0.55" />
            <ellipse cx="85" cy="74" rx="6" ry="4" fill="#F29A8A" opacity="0.55" />
            <path
                d="M57 70H63L60 73Z"
                fill="#C2574F"
                stroke="#C2574F"
                stroke-width="2"
                stroke-linejoin="round"
            />
        </>
    );
}

/** Round eyes with a glint, looking `dx`, `dy` away from centre. */
function Eyes(p: { dx?: number; dy?: number }): JSX.Element {
    const x = (): number => p.dx ?? 0;
    const y = (): number => p.dy ?? 0;

    return (
        <>
            <circle cx={46 + x()} cy={63 + y()} r="6.5" fill={INK} />
            <circle cx={74 + x()} cy={63 + y()} r="6.5" fill={INK} />
            <circle cx={48.5 + x()} cy={60.5 + y()} r="2.2" fill="#fff" />
            <circle cx={76.5 + x()} cy={60.5 + y()} r="2.2" fill="#fff" />
        </>
    );
}

function Paw(p: { x: number; y: number }): JSX.Element {
    return <ellipse cx={p.x} cy={p.y} rx="6" ry="4.5" fill={FUR_SHADE} />;
}

function Feet(): JSX.Element {
    return (
        <>
            <ellipse cx="45" cy="104" rx="9" ry="5" fill={FUR_SHADE} />
            <ellipse cx="75" cy="104" rx="9" ry="5" fill={FUR_SHADE} />
        </>
    );
}

function OpenMouth(): JSX.Element {
    return <path d="M54 76Q60 86 66 76Z" fill={INK} />;
}

/** The mascot: a runner hamster in a π headband. Pure decoration; the words around it carry the meaning. */
export default function Rho(p: RhoProps): JSX.Element {
    return (
        <svg
            width={p.size}
            height={p.size}
            viewBox="0 0 120 120"
            aria-hidden="true"
            data-rho
            data-mood={p.mood}
            style={{ display: "block", overflow: "visible", "flex-shrink": "0" }}
        >
            <Show
                when={p.mood === "running"}
                fallback={<ellipse cx="60" cy="110" rx="30" ry="5" fill="#000" opacity="0.2" />}
            >
                <circle cx="60" cy="62" r="56" fill="none" stroke="var(--line)" stroke-width="5" />
            </Show>
            <Back />
            <Show
                when={p.mood !== "running"}
                fallback={
                    <>
                        <ellipse
                            cx="38"
                            cy="102"
                            rx="9"
                            ry="5"
                            fill={FUR_SHADE}
                            transform="rotate(-25 38 102)"
                        />
                        <ellipse
                            cx="82"
                            cy="100"
                            rx="9"
                            ry="5"
                            fill={FUR_SHADE}
                            transform="rotate(25 82 100)"
                        />
                    </>
                }
            >
                <Feet />
            </Show>
            <Switch>
                <Match when={p.mood === "cheer"}>
                    <path
                        d="M28 70Q16 60 18 44M92 70Q104 60 102 44"
                        fill="none"
                        stroke={FUR_SHADE}
                        stroke-width="9"
                        stroke-linecap="round"
                    />
                </Match>
                <Match when={p.mood === "waving"}>
                    <path
                        d="M92 72Q106 62 104 46"
                        fill="none"
                        stroke={FUR_SHADE}
                        stroke-width="9"
                        stroke-linecap="round"
                    />
                    <path
                        d="M110 34L116 29M113 43L119 42"
                        fill="none"
                        stroke="var(--text-2)"
                        stroke-width="3"
                        stroke-linecap="round"
                    />
                </Match>
            </Switch>
            <Body />
            <Switch>
                <Match when={p.mood === "happy"}>
                    <Eyes />
                    <path d="M54 77Q57 81 60 77Q63 81 66 77" {...LINE} stroke-width="2.5" />
                    <Paw x={49} y={91} />
                    <Paw x={71} y={91} />
                </Match>
                <Match when={p.mood === "cheer"}>
                    <path d="M39 64Q46 56 53 64M67 64Q74 56 81 64" {...LINE} stroke-width="3.5" />
                    <path d="M52 76Q60 92 68 76Z" fill={INK} />
                    <path d="M56 84Q60 80 64 84Q60 88 56 84Z" fill="#FF8A8A" />
                    <g data-rho-confetti>
                        <rect
                            x="8"
                            y="12"
                            width="7"
                            height="7"
                            rx="1.5"
                            fill="#FFC800"
                            transform="rotate(20 11 15)"
                        />
                        <rect x="104" y="10" width="7" height="7" rx="1.5" fill="#1CB0F6" />
                        <circle cx="60" cy="12" r="3.5" fill="#FF4B4B" />
                        <circle cx="22" cy="28" r="2.5" fill="#CE82FF" />
                    </g>
                </Match>
                <Match when={p.mood === "proud"}>
                    <path d="M40 63Q46 68 52 63M68 63Q74 68 80 63" {...LINE} stroke-width="3.5" />
                    <path d="M53 76Q60 83 67 76" {...LINE} stroke-width="3" />
                    <path d="M89 66Q99 77 95 88Q89 96 82 89Q77 81 85 74Q87 80 89 66Z" fill="#FF9600" />
                    <path d="M88 80Q92 85 90 89Q86 92 84 88Q83 84 88 80Z" fill="#FFC800" />
                    <Paw x={49} y={91} />
                    <Paw x={80} y={93} />
                </Match>
                <Match when={p.mood === "oops"}>
                    <Eyes dx={-1} dy={3} />
                    <path
                        d="M37 55L51 52M83 55L69 52M54 79Q57 76 60 79Q63 82 66 79"
                        {...LINE}
                        stroke-width="3"
                    />
                    <path d="M100 22Q108 34 100 40Q92 34 100 22Z" fill="#1CB0F6" />
                    <Paw x={49} y={91} />
                    <Paw x={71} y={91} />
                </Match>
                <Match when={p.mood === "thinking"}>
                    <Eyes dx={-2} dy={-2} />
                    <path d="M55 79Q61 77 66 80" {...LINE} stroke-width="2.5" />
                    <Paw x={49} y={91} />
                    <Paw x={70} y={86} />
                </Match>
                <Match when={p.mood === "sleepy"}>
                    <path d="M40 64Q46 67 52 64M68 64Q74 67 80 64" {...LINE} stroke-width="3" />
                    <ellipse cx="60" cy="79" rx="3" ry="3.5" fill={INK} />
                    <Paw x={49} y={91} />
                    <Paw x={71} y={91} />
                </Match>
                <Match when={p.mood === "waving"}>
                    <Eyes dx={1} dy={-1} />
                    <OpenMouth />
                    <Paw x={49} y={91} />
                </Match>
                <Match when={p.mood === "running"}>
                    <Eyes dx={1} />
                    <path d="M38 55L52 58M82 55L68 58" {...LINE} stroke-width="3" />
                    <OpenMouth />
                    <Paw x={44} y={88} />
                    <Paw x={76} y={92} />
                </Match>
            </Switch>
        </svg>
    );
}
