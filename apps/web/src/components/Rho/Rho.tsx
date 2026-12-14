import type { LevelGain } from "@spidrun/core";
import { createUniqueId, type JSX, Match, Show, Switch } from "solid-js";

export const RHO_MOODS = [
    "happy",
    "cheer",
    "proud",
    "oops",
    "worried",
    "angry",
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

const FUR = "#edab5c";
const SHADE = "#bc733d";
const EAR = "#f3a18a";
const CREAM = "#ffe4b9";
const BAND = "#58cc02";
const BAND_SHADE = "#328a10";
const INK = "#35241d";
const LINE = { fill: "none", stroke: INK, "stroke-linecap": "round", "stroke-linejoin": "round" } as const;

const BODY =
    "M60 26C82 26 98 37 102 55C107 75 99 92 85 99C73 105 48 105 35 99C20 92 13 74 18 55C22 37 39 26 60 26Z";

function Ears(): JSX.Element {
    return (
        <g>
            <circle cx="27" cy="33" r="13" fill={SHADE} />
            <circle cx="93" cy="33" r="13" fill={SHADE} />
            <circle cx="26" cy="31" r="11.5" fill={FUR} />
            <circle cx="94" cy="31" r="11.5" fill={FUR} />
            <circle cx="27" cy="32" r="6.2" fill={EAR} />
            <circle cx="93" cy="32" r="6.2" fill={EAR} />
        </g>
    );
}

function Ribbon(): JSX.Element {
    return (
        <g data-rho-band-knot>
            <path d="M95 50C101 45 110 44 117 45L112 49L117 51C109 54 103 55 96 55Z" fill={BAND_SHADE} />
            <path d="M96 53C104 52 112 57 115 63L110 62L111 67C105 65 101 60 95 58Z" fill={BAND} />
            <path d="M96 49L101 51V56L96 59L93 55Z" fill={BAND_SHADE} />
        </g>
    );
}

const BAND_FACE = "M20 48C41 36 78 36 100 47L101 54C80 44 41 44 19 55Z";

function Headband(): JSX.Element {
    const clip = `rho-band-${createUniqueId()}`;

    return (
        <g>
            <defs>
                <clipPath id={clip}>
                    <path d={BAND_FACE} />
                </clipPath>
            </defs>
            <path d="M20 49C41 37 78 37 100 48L102 57C80 47 41 47 18 58Z" fill={BAND_SHADE} />
            <path d={BAND_FACE} fill={BAND} />
            <path
                data-rho-pi
                clip-path={`url(#${clip})`}
                d="M55 41.5Q60 40.7 66 41.5M57.8 41.2L57.1 45M63.3 41.2V44Q63.3 45 64.5 44.8"
                fill="none"
                stroke="#efffcf"
                stroke-width="1.7"
                stroke-linecap="round"
            />
        </g>
    );
}

function Body(): JSX.Element {
    return (
        <g>
            <path d={BODY} fill={SHADE} transform="translate(0 3)" />
            <path d={BODY} fill={FUR} />
            <path
                d="M29 77C29 70 36 67 44 68C51 68 55 74 60 74C65 74 70 68 77 68C86 67 92 71 91 78C90 93 77 101 60 101C43 101 30 93 29 77Z"
                fill={CREAM}
            />
            <path d="M37 74h4M79 74h4" stroke="#dc8264" stroke-width="2.6" stroke-linecap="round" />
            <path d="M55.5 69.8Q60 68.5 64.5 69.8L61.3 73.3Q60 74.4 58.7 73.3Z" fill={INK} />

            <Headband />
        </g>
    );
}

function Eyes(p: { dx?: number; dy?: number; focused?: boolean }): JSX.Element {
    const x = () => p.dx ?? 0;
    const y = () => p.dy ?? 0;
    const height = () => (p.focused ? 5 : 6);

    return (
        <>
            <ellipse cx={46 + x()} cy={62 + y()} rx="5.6" ry={height()} fill={INK} />
            <ellipse cx={74 + x()} cy={62 + y()} rx="5.6" ry={height()} fill={INK} />
            <circle cx={47.5 + x()} cy={60 + y()} r="1.6" fill="#fff5df" />
            <circle cx={75.5 + x()} cy={60 + y()} r="1.6" fill="#fff5df" />
        </>
    );
}

function Paw(p: { x: number; y: number; angle: number }): JSX.Element {
    return (
        <g transform={`translate(${p.x} ${p.y}) rotate(${p.angle})`}>
            <path d="M-9-3C-6-7 4-6 7-2C10 1 8 5 4 5L-3 4C-8 3-10 0-9-3Z" fill={SHADE} />
            <path d="M-8-4C-5-7 3-7 6-3C8-1 7 2 3 2L-3 1C-7 0-9-1-8-4Z" fill={FUR} />
        </g>
    );
}

function Feet(p: { running: boolean }): JSX.Element {
    return (
        <Show
            when={p.running}
            fallback={
                <>
                    <ellipse cx="43" cy="101" rx="11" ry="5.5" fill={SHADE} />
                    <ellipse cx="77" cy="101" rx="11" ry="5.5" fill={SHADE} />
                </>
            }
        >
            <path d="M44 97C39 94 33 97 30 103C29 107 34 109 40 106L50 101Z" fill={SHADE} />
            <path d="M76 94C81 92 88 93 92 96C95 99 91 102 86 102L73 100Z" fill={SHADE} />
        </Show>
    );
}

function RaisedPaws(p: { mood: RhoMood }): JSX.Element {
    return (
        <Switch>
            <Match when={p.mood === "cheer"}>
                <path
                    d="M29 77C20 72 16 62 17 51M91 77C100 72 104 62 103 51"
                    fill="none"
                    stroke={SHADE}
                    stroke-width="10"
                    stroke-linecap="round"
                />
                <Paw x={17} y={52} angle={72} />
                <Paw x={103} y={52} angle={108} />
            </Match>
            <Match when={p.mood === "waving"}>
                <path
                    d="M91 78C101 74 107 65 107 55"
                    fill="none"
                    stroke={SHADE}
                    stroke-width="10"
                    stroke-linecap="round"
                />
                <Paw x={106} y={54} angle={67} />
            </Match>
        </Switch>
    );
}

/** Decoration only. The surrounding UI describes what happened. */
export default function Rho(p: RhoProps): JSX.Element {
    const running = () => p.mood === "running";

    return (
        <svg
            width={p.size}
            height={p.size}
            viewBox="0 0 120 120"
            aria-hidden="true"
            data-rho
            data-mood={p.mood}
            style={{ display: "block", "flex-shrink": "0" }}
        >
            <ellipse cx="60" cy="108" rx="31" ry="4" fill="#11171b" opacity="0.23" />
            <Show when={running()}>
                <path
                    data-rho-motion
                    d="M7 72H16M4 82H14"
                    fill="none"
                    stroke="var(--text-2)"
                    opacity="0.55"
                    stroke-width="3"
                    stroke-linecap="round"
                />
            </Show>
            <g data-rho-pose transform={running() ? "translate(-4 0) rotate(7 60 68)" : undefined}>
                <Ears />
                <Ribbon />
                <Feet running={running()} />
                <RaisedPaws mood={p.mood} />
                <Body />
                <Switch>
                    <Match when={p.mood === "happy"}>
                        <Eyes />
                        <path d="M54 77Q60 83 66 76.5" {...LINE} stroke-width="2.7" />
                        <Paw x={36} y={85} angle={44} />
                        <Paw x={84} y={85} angle={136} />
                    </Match>
                    <Match when={p.mood === "cheer"}>
                        <path d="M40 64Q46 56 52 64M68 64Q74 56 80 64" {...LINE} stroke-width="3.3" />
                        <path d="M51 76Q60 93 69 76Z" fill={INK} />
                        <path d="M56 84Q60 81 64 84Q60 88 56 84Z" fill={EAR} />
                        <g data-rho-confetti>
                            <path
                                d="M15 22l1.5 4.5L21 28l-4.5 1.5L15 34l-1.5-4.5L9 28l4.5-1.5Z"
                                fill="#ffb629"
                            />
                            <path
                                d="M103 12l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2Z"
                                fill="#8f87ee"
                            />
                            <circle cx="55" cy="15" r="2.4" fill="#ff866f" />
                        </g>
                    </Match>
                    <Match when={p.mood === "proud"}>
                        <path d="M40 63Q46 67 52 63M68 63Q74 67 80 63" {...LINE} stroke-width="3.3" />
                        <path d="M53 76Q60 84 67 76" {...LINE} stroke-width="2.8" />
                        <Paw x={36} y={85} angle={44} />
                        <Paw x={84} y={85} angle={136} />
                    </Match>
                    <Match when={p.mood === "oops"}>
                        <Eyes dx={-1} dy={2} />
                        <path d="M39 54L50 52M81 54L70 52M55 80Q60 76 65 80" {...LINE} stroke-width="2.8" />
                        <path d="M103 23C108 30 108 33 103 35C98 33 98 30 103 23Z" fill="#75cbee" />
                        <Paw x={37} y={85} angle={44} />
                        <Paw x={82} y={87} angle={136} />
                    </Match>
                    <Match when={p.mood === "worried"}>
                        <Eyes dy={1} />
                        <path
                            d="M39 55Q44 51 51 52M69 52Q76 51 81 55M54 81Q60 75 66 81"
                            {...LINE}
                            stroke-width="2.8"
                        />
                        <Paw x={51} y={89} angle={20} />
                        <Paw x={69} y={89} angle={160} />
                    </Match>
                    <Match when={p.mood === "angry"}>
                        <Eyes dy={1} focused />
                        <path d="M38 52L51 57M69 57L82 52M53 80Q60 75 67 80" {...LINE} stroke-width="3.3" />
                        <Paw x={55} y={92} angle={20} />
                        <Paw x={67} y={89} angle={158} />
                    </Match>
                    <Match when={p.mood === "thinking"}>
                        <Eyes dx={-1.5} dy={-1.4} />
                        <path d="M56 78Q61 76 65 78" {...LINE} stroke-width="2.5" />
                        <Paw x={37} y={86} angle={46} />
                        <Paw x={73} y={86} angle={-31} />
                    </Match>
                    <Match when={p.mood === "sleepy"}>
                        <path d="M40 64Q46 67 52 63M68 63Q74 67 80 64" {...LINE} stroke-width="3" />
                        <ellipse cx="60" cy="78.6" rx="3.3" ry="3.5" fill={INK} />
                        <Paw x={37} y={86} angle={42} />
                        <Paw x={83} y={86} angle={138} />
                    </Match>
                    <Match when={p.mood === "waving"}>
                        <Eyes dx={1} dy={-1} />
                        <path d="M53 76Q60 90 67 76Z" fill={INK} />
                        <Paw x={37} y={85} angle={44} />
                    </Match>
                    <Match when={running()}>
                        <Eyes dx={1.5} focused />
                        <path d="M39 53L50 55M71 55L82 53M55 77Q61 80 67 75" {...LINE} stroke-width="2.9" />
                        <Paw x={37} y={86} angle={16} />
                        <Paw x={80} y={85} angle={-31} />
                    </Match>
                </Switch>
            </g>
            <Show when={p.mood === "waving"}>
                <path
                    d="M110 40l4-4M113 46l5-2"
                    fill="none"
                    stroke="var(--text-2)"
                    opacity=".7"
                    stroke-width="2.4"
                    stroke-linecap="round"
                />
            </Show>
        </svg>
    );
}
