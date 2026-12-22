import type { JSX } from "solid-js";

export type RhoMood = "happy" | "waving" | "running" | "cheer";

const INK = "#35241d";
const GLINT = "#fff5df";
const FUR = "#edab5c";
const SHADE = "#bc733d";
const EAR = "#f3a18a";
const CREAM = "#ffe4b9";
const BLUSH = "#f0866b";
const BAND = "#58cc02";
const BAND_SHADE = "#328a10";

const BODY =
    "M60 26C82 26 98 37 102 55C107 75 99 92 85 99C73 105 48 105 35 99C20 92 13 74 18 55C22 37 39 26 60 26Z";
const HEADBAND =
    "M20.6 47.5C41 36 79 36 99.4 47.5L100.5 50L101.6 53L102.3 56.5C80 46 40 46 17.7 56.5L18.2 54L19.5 50Z";

function Line(props: { d: string; width?: number; color?: string }) {
    return (
        <path
            d={props.d}
            fill="none"
            stroke={props.color ?? INK}
            stroke-width={props.width ?? 2.8}
            stroke-linecap="round"
            stroke-linejoin="round"
        />
    );
}

function Ear(props: { x: number }) {
    return (
        <>
            <circle cx={props.x} cy="34.5" r="12.5" fill={SHADE} />
            <circle cx={props.x} cy="32" r="12" fill={FUR} />
            <circle cx={props.x} cy="32.5" r="6.4" fill={EAR} />
        </>
    );
}

function Eyes(props: { dx?: number; dy?: number; ry?: number }) {
    const eye = (x: number) => (
        <>
            <ellipse
                cx={x + (props.dx ?? 0)}
                cy={62 + (props.dy ?? 0)}
                rx="5.6"
                ry={props.ry ?? 6}
                fill={INK}
            />
            <circle cx={x + 1.5 + (props.dx ?? 0)} cy={60 + (props.dy ?? 0)} r="1.6" fill={GLINT} />
        </>
    );

    return (
        <>
            {eye(46)}
            {eye(74)}
        </>
    );
}

/** The shadow drops straight down whatever way the paw turns. */
function Paw(props: { x: number; y: number; angle: number }) {
    return (
        <>
            <g transform={`translate(${props.x} ${props.y + 2.2}) rotate(${props.angle})`}>
                <ellipse rx="8.4" ry="5" fill={SHADE} />
            </g>
            <g transform={`translate(${props.x} ${props.y}) rotate(${props.angle})`}>
                <ellipse rx="8" ry="4.7" fill={FUR} />
            </g>
        </>
    );
}

/** A raised arm grows from behind the body, so only the part outside it shows. */
function Arm(props: { d: string; x: number; y: number; angle: number }) {
    return (
        <>
            <Line d={props.d} width={11} color={SHADE} />
            <Line d={props.d} width={8.4} color={FUR} />
            <Paw x={props.x} y={props.y} angle={props.angle} />
        </>
    );
}

interface Mood {
    behind?: () => JSX.Element;
    face: () => JSX.Element;
    front?: () => JSX.Element;
    around?: () => JSX.Element;
}

const MOODS: Record<RhoMood, Mood> = {
    happy: {
        face: () => (
            <>
                <Eyes />
                <Line d="M54 77Q60 83 66 76.5" width={2.7} />
            </>
        ),
        front: () => (
            <>
                <Paw x={36} y={85} angle={44} />
                <Paw x={84} y={85} angle={136} />
            </>
        ),
    },
    waving: {
        behind: () => <Arm d="M93 75C103 69 109 59 110 48" x={110} y={46} angle={70} />,
        face: () => (
            <>
                <Eyes dx={1} dy={-1} />
                <path d="M53 76Q60 90 67 76Z" fill={INK} />
            </>
        ),
        front: () => <Paw x={37} y={85} angle={44} />,
    },
    running: {
        face: () => (
            <>
                <Eyes dx={1.5} ry={5} />
                <Line d="M39 53L50 55M71 55L82 53M55 77Q61 80 67 75" width={2.9} />
            </>
        ),
        front: () => (
            <>
                <Paw x={37} y={86} angle={16} />
                <Paw x={80} y={85} angle={-31} />
            </>
        ),
    },
    cheer: {
        behind: () => (
            <>
                <Arm d="M27 74C17 68 11 58 11 47" x={11} y={45} angle={78} />
                <Arm d="M93 74C103 68 109 58 109 47" x={109} y={45} angle={102} />
            </>
        ),
        face: () => (
            <>
                <Line d="M40 64Q46 56 52 64M68 64Q74 56 80 64" width={3.3} />
                <path d="M51 76Q60 93 69 76Z" fill={INK} />
                <path d="M56 84Q60 81 64 84Q60 88 56 84Z" fill={EAR} />
            </>
        ),
        around: () => (
            <>
                <path d="M15 22l1.5 4.5L21 28l-4.5 1.5L15 34l-1.5-4.5L9 28l4.5-1.5Z" fill="#ffb629" />
                <path d="M103 12l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2Z" fill="#8f87ee" />
                <circle cx="55" cy="15" r="2.4" fill="#ff866f" />
            </>
        ),
    },
};

/** Rho, the bear. Always decoration: what he feels is also said in words next to him. */
export function Rho(props: { mood: RhoMood; class?: string }) {
    const mood = () => MOODS[props.mood];
    const running = () => props.mood === "running";

    return (
        <svg class={props.class} viewBox="0 0 120 120" aria-hidden="true" data-mood={props.mood}>
            <ellipse cx="60" cy="108" rx="31" ry="4" fill="rgb(17 23 27 / 23%)" />
            {running() && (
                <g opacity="0.55">
                    <Line d="M7 72H16M4 82H14" width={3} color="var(--dim)" />
                </g>
            )}
            <g transform={running() ? "translate(-4 0) rotate(7 60 68)" : undefined}>
                <Ear x={27} />
                <Ear x={93} />
                <path
                    d="M98 49C104 44 110 42 116.5 42.5L112.5 47L117 50.5C110 52.5 104 53.5 98 54Z"
                    fill={BAND_SHADE}
                />
                <path d="M98 53C105 54 111 58 114 64L109 63L110 68.5C104 65.5 100 61.5 97 58Z" fill={BAND} />
                {running() ? (
                    <>
                        <path d="M44 97C39 94 33 97 30 103C29 107 34 109 40 106L50 101Z" fill={SHADE} />
                        <path d="M76 94C81 92 88 93 92 96C95 99 91 102 86 102L73 100Z" fill={SHADE} />
                    </>
                ) : (
                    <>
                        <ellipse cx="43" cy="101" rx="10.5" ry="5.5" fill={SHADE} />
                        <ellipse cx="77" cy="101" rx="10.5" ry="5.5" fill={SHADE} />
                    </>
                )}
                {mood().behind?.()}
                <path d={BODY} fill={SHADE} transform="translate(0 3)" />
                <path d={BODY} fill={FUR} />
                <path
                    d="M29 77C29 70 36 67 44 68C51 68 55 74 60 74C65 74 70 68 77 68C86 67 92 71 91 78C90 93 77 101 60 101C43 101 30 93 29 77Z"
                    fill={CREAM}
                />
                <g opacity="0.55">
                    <ellipse cx="38.5" cy="74.5" rx="4.4" ry="2.5" fill={BLUSH} />
                    <ellipse cx="81.5" cy="74.5" rx="4.4" ry="2.5" fill={BLUSH} />
                </g>
                <path d="M55.5 69.8Q60 68.5 64.5 69.8L61.3 73.3Q60 74.4 58.7 73.3Z" fill={INK} />
                <path d={HEADBAND} fill={BAND_SHADE} transform="translate(0 2.6)" />
                <path d={HEADBAND} fill={BAND} />
                <Line
                    d="M55 41.5Q60 40.7 66 41.5M57.8 41.2L57.1 45M63.3 41.2V44Q63.3 45 64.5 44.8"
                    width={1.7}
                    color="#efffcf"
                />
                <ellipse cx="99.6" cy="51.6" rx="3.6" ry="4.6" fill={BAND_SHADE} />
                {mood().face()}
                {mood().front?.()}
            </g>
            {mood().around?.()}
        </svg>
    );
}
