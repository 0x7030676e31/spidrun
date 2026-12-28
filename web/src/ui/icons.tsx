import { createUniqueId, For, type JSX, Show } from "solid-js";

import type { FlameColors } from "../lib/heat";

function Stroke(props: { width?: number; children: JSX.Element }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width={props.width ?? 2.25}
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            {props.children}
        </svg>
    );
}

export const CloseIcon = () => (
    <Stroke width={3}>
        <path d="M5 5l14 14M19 5 5 19" />
    </Stroke>
);

export const TickIcon = () => (
    <Stroke width={4}>
        <path d="m5 12.5 5 5L19.5 7" />
    </Stroke>
);

/** As heavy as the digits it stands beside on the keypad. */
export const KeyTickIcon = () => (
    <Stroke width={2.9}>
        <path d="M5.1 12.2 9.2 16.5Q9.8 17.1 10.4 16.4L19.1 6.8" />
    </Stroke>
);

/** A cloud that can't be reached. */
export const WaitIcon = () => (
    <Stroke width={2.5}>
        <path d="M8.2 6.6A6 6 0 0 1 17.6 10a4.2 4.2 0 0 1 2.9 6.6M16.5 18.5H7a4.5 4.5 0 0 1-1-8.9M4 4l16.5 16.5" />
    </Stroke>
);

export const AlertIcon = () => (
    <Stroke width={2.75}>
        <circle cx="12" cy="12" r="9.5" />
        <path d="M12 7.2v5.6M12 16.6v.01" />
    </Stroke>
);

export const NextIcon = () => (
    <Stroke width={3}>
        <path d="m9 5 7 7-7 7" />
    </Stroke>
);

export const BackIcon = () => (
    <Stroke width={3}>
        <path d="M20 12H5M11.5 5.5 5 12l6.5 6.5" />
    </Stroke>
);

export const DownIcon = () => (
    <Stroke width={3.5}>
        <path d="M12 4v15M5.5 12.5 12 19l6.5-6.5" />
    </Stroke>
);

export const ListIcon = () => (
    <Stroke width={3}>
        <path d="M9.5 6H20M9.5 12H20M9.5 18H20M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
    </Stroke>
);

export const EyeIcon = () => (
    <Stroke width={2.6}>
        <path d="M2.5 12C5 7.5 8.3 5.5 12 5.5s7 2 9.5 6.5c-2.5 4.5-5.8 6.5-9.5 6.5s-7-2-9.5-6.5z" />
        <circle cx="12" cy="12" r="2.6" fill="currentColor" />
    </Stroke>
);

export const EyeOffIcon = () => (
    <Stroke width={2.6}>
        <path d="M9.7 5.8A9 9 0 0 1 12 5.5c3.7 0 7 2 9.5 6.5a17 17 0 0 1-2.5 3.4M6.3 7.3A15 15 0 0 0 2.5 12c2.5 4.5 5.8 6.5 9.5 6.5a9 9 0 0 0 4.6-1.3M4 4l16 16" />
    </Stroke>
);

export const HomeIcon = () => (
    <Stroke>
        <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
        <path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </Stroke>
);

export const MapIcon = () => (
    <Stroke>
        <path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z" />
        <path d="M15 5.764v15M9 3.236v15" />
    </Stroke>
);

export const TimerIcon = () => (
    <Stroke>
        <path d="M10 2h4M12 14l3-3" />
        <circle cx="12" cy="14" r="8" />
    </Stroke>
);

export const BarsIcon = () => (
    <Stroke>
        <path d="M3 3v16a2 2 0 0 0 2 2h16M8 17v-3M13 17V5M18 17V9" />
    </Stroke>
);

export const GearIcon = () => (
    <Stroke>
        <path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" />
        <circle cx="12" cy="12" r="3" />
    </Stroke>
);

export const PersonIcon = () => (
    <Stroke>
        <circle cx="12" cy="8" r="4.5" />
        <path d="M4 20.5c1-4 4-6 8-6s7 2 8 6" />
    </Stroke>
);

export const PhoneIcon = () => (
    <Stroke>
        <rect x="6.5" y="2.5" width="11" height="19" rx="2.6" />
        <path d="M11 18h2" />
    </Stroke>
);

export const TagIcon = () => (
    <Stroke>
        <path d="M3.5 5.5v6.2a2 2 0 0 0 .6 1.4l7.3 7.3a2 2 0 0 0 2.8 0l6.2-6.2a2 2 0 0 0 0-2.8l-7.3-7.3a2 2 0 0 0-1.4-.6H5.5a2 2 0 0 0-2 2Z" />
        <path d="M8 8h.01" />
    </Stroke>
);

export const ShieldIcon = () => (
    <Stroke>
        <path d="M12 3 4.5 5.8v5.4c0 4.6 3 7.9 7.5 9.8 4.5-1.9 7.5-5.2 7.5-9.8V5.8Z" />
    </Stroke>
);

export const PageIcon = () => (
    <Stroke>
        <path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
        <path d="M9 12.5h6M9 16.5h4" />
    </Stroke>
);

export const KeysIcon = () => (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        {[2.5, 9.5, 16.5].flatMap((y) =>
            (y > 16 ? [9.5] : [3, 9.5, 16]).map((x) => <rect x={x} y={y} width="5" height="5" rx="1.6" />),
        )}
    </svg>
);

export const EndlessIcon = () => (
    <Stroke>
        <path d="M6 16c5 0 7-8 12-8a4 4 0 0 1 0 8c-5 0-7-8-12-8a4 4 0 1 0 0 8" />
    </Stroke>
);

export const BlanksIcon = () => (
    <Stroke>
        <path d="M4 7.5h7M4 12h16M13 16.5h7" />
    </Stroke>
);

export const WidgetsIcon = () => (
    <Stroke>
        <rect x="3.5" y="3.5" width="17" height="7.5" rx="2.2" />
        <rect x="3.5" y="14.5" width="6.5" height="6" rx="1.8" />
        <rect x="13.5" y="14.5" width="7" height="6" rx="1.8" />
    </Stroke>
);

export const AgainIcon = () => (
    <Stroke>
        <path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5" />
    </Stroke>
);

export const SearchIcon = () => (
    <Stroke>
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4.5 4.5" />
    </Stroke>
);

export const GroupsIcon = () => (
    <Stroke width={2.6}>
        <path d="M4 7h3.5M10.3 7h3.5M16.5 7H20M4 12h3.5M10.3 12h3.5M16.5 12H20M4 17h3.5M10.3 17h3.5M16.5 17H20" />
    </Stroke>
);

export const DeleteIcon = () => (
    <Stroke width={2.35}>
        <path d="M8.65 5.2H18.15Q20.35 5.2 20.35 7.4V16.6Q20.35 18.8 18.15 18.8H8.65Q7.95 18.8 7.45 18.2L2.55 12.8Q1.85 12 2.55 11.2L7.45 5.8Q7.95 5.2 8.65 5.2ZM10.65 9.4l5.2 5.2M15.85 9.4l-5.2 5.2" />
    </Stroke>
);

export const BookIcon = () => (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M11 5.5C9 4 6 3.6 3 4a1 1 0 0 0-1 1v13a1 1 0 0 0 1.1 1c2.9-.3 5.7.2 7.9 1.7zM13 5.5c2-1.5 5-1.9 8-1.5a1 1 0 0 1 1 1v13a1 1 0 0 1-1.1 1c-2.9-.3-5.7.2-7.9 1.7z" />
    </svg>
);

export const BoltIcon = () => (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M13.7 2.4c.9-.9 2.3-.1 2 1.1L14.3 9.5h4.2c1.3 0 1.9 1.5 1 2.4l-9.2 9.7c-.9.9-2.3.1-2-1.1l1.4-6H5.5c-1.3 0-1.9-1.5-1-2.4z" />
    </svg>
);

/** One right after another. */
export const RowIcon = () => (
    <Stroke width={2.8}>
        <path d="M3 12.5 6.5 16 12 9.5M11.5 15l1 1L21 7.5" />
    </Stroke>
);

export const SunIcon = () => (
    <Stroke width={2.6}>
        <circle cx="12" cy="12" r="4.6" fill="currentColor" />
        <path d="M12 2v1.5M12 20.5V22M2 12h1.5M20.5 12H22M5 5l1 1M18 18l1 1M19 5l-1 1M6 18l-1 1" />
    </Stroke>
);

export const HourglassIcon = () => (
    <Stroke width={2.5}>
        <path d="M6 3h12M6 21h12M7.5 3v3.2c0 3.3 4.5 4 4.5 5.8s-4.5 2.5-4.5 5.8V21M16.5 3v3.2c0 3.3-4.5 4-4.5 5.8s4.5 2.5 4.5 5.8V21" />
    </Stroke>
);

export const PinIcon = () => (
    <Stroke width={2.5}>
        <path d="M12 21.5S4.8 15.4 4.8 9.8a7.2 7.2 0 0 1 14.4 0c0 5.6-7.2 11.7-7.2 11.7Z" />
        <circle cx="12" cy="9.8" r="2.4" />
    </Stroke>
);

export const SparkIcon = () => (
    <Stroke width={2.5}>
        <path d="M12 3c.9 5.6 3.4 8.1 9 9-5.6.9-8.1 3.4-9 9-.9-5.6-3.4-8.1-9-9 5.6-.9 8.1-3.4 9-9Z" />
    </Stroke>
);

export const AwardIcon = () => (
    <Stroke>
        <circle cx="12" cy="8" r="6" />
        <path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526" />
    </Stroke>
);

export const TargetIcon = () => (
    <Stroke width={2.6}>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="4.6" />
        <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    </Stroke>
);

export const GiftIcon = () => (
    <Stroke>
        <rect x="3" y="8" width="18" height="4" rx="1" />
        <path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
        <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
    </Stroke>
);

export const ShareIcon = () => (
    <Stroke>
        <path d="M12 3.5V15M7.5 7.5 12 3l4.5 4.5M5 12.5v6A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5v-6" />
    </Stroke>
);

export const SaveIcon = () => (
    <Stroke>
        <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />
    </Stroke>
);

export const SlidersIcon = () => (
    <Stroke>
        <path d="M21 5H11M5 5H3M21 12h-2M13 12H3M21 19h-9M6 19H3" />
        <circle cx="8" cy="5" r="3" />
        <circle cx="16" cy="12" r="3" />
        <circle cx="9" cy="19" r="3" />
    </Stroke>
);

export const StopIcon = () => (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <rect x="5" y="5" width="14" height="14" rx="4" />
    </svg>
);

export const HeartIcon = () => (
    <svg viewBox="0 0 28 26" aria-hidden="true">
        <path
            d="M14 25C5 18.5 1 14 1 8.5 1 4.5 4 1.5 7.7 1.5c2.6 0 5 1.4 6.3 3.8 1.3-2.4 3.7-3.8 6.3-3.8C24 1.5 27 4.5 27 8.5 27 14 23 18.5 14 25z"
            fill="currentColor"
        />
        <path
            d="M7.6 5.2C5.8 5.2 4.6 6.6 4.6 8.5"
            fill="none"
            stroke="#fff"
            stroke-opacity="0.55"
            stroke-width="2.4"
            stroke-linecap="round"
        />
    </svg>
);

export const LockIcon = () => (
    <Stroke width={2.5}>
        <rect x="4" y="11" width="16" height="10" rx="2.5" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </Stroke>
);

export const ShirtIcon = () => (
    <Stroke>
        <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />
    </Stroke>
);

/** What is a shade darker on something gray. */
const GRAY_SHADE = "color-mix(in srgb, var(--lock-ink) 45%, var(--lock))";

/** The outer flame and its core. Without colors it is out. */
export const FlameIcon = (props: { lit: FlameColors | null }) => {
    const id = createUniqueId();
    const outer = () => props.lit?.[0] ?? "var(--lock)";
    const shades = () => {
        const colors = outer();

        return typeof colors === "string" ? null : colors;
    };
    const fill = () => {
        const colors = outer();

        return typeof colors === "string" ? colors : `url(#${id})`;
    };

    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <Show when={shades()}>
                {(colors) => (
                    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="2" x2="0" y2="23">
                        <For each={colors()}>
                            {(color, i) => <stop offset={i() / (colors().length - 1)} stop-color={color} />}
                        </For>
                    </linearGradient>
                )}
            </Show>
            <g transform="translate(.9 .7) scale(.925)" stroke-width="1.2" stroke-linejoin="round">
                <path
                    d="M13.2 1.5C13.5 5 15.7 6.8 17.5 8.9 19.3 11 20.6 12.9 20.6 15.3A8.6 8.6 0 0 1 3.4 15.3C3.4 12.3 4.6 10 6.2 8 7.2 9.6 8 10.3 9.2 10.5 8.8 6.8 10.3 3.7 13.2 1.5Z"
                    fill={fill()}
                    stroke={fill()}
                />
                <path
                    d="M12.3 11.8C12.8 13.7 16.2 14.7 16.2 17.6A4.2 4.2 0 0 1 7.8 17.6C7.8 15.2 10.6 14.3 12.3 11.8Z"
                    fill={props.lit?.[1] ?? GRAY_SHADE}
                    stroke={props.lit?.[1] ?? GRAY_SHADE}
                />
            </g>
        </svg>
    );
};

export const CoinIcon = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="13" r="9.6" fill="#dc8a00" />
        <circle cx="12" cy="11.2" r="9.6" fill="#ffc42e" />
        <path
            d="M7.6 9.4Q8 8.2 9.6 8.2H16.2M10.2 8.6Q10.2 12.6 8.9 14.4M13.9 8.6V12.7Q14 14.7 16 14"
            fill="none"
            stroke="#dc8a00"
            stroke-width="2"
            stroke-linecap="round"
        />
    </svg>
);

/** Gray until there is a best run. `plain` takes the color around it. */
export const TrophyIcon = (props: { won?: boolean; plain?: boolean }) => {
    const face = () => (props.plain ? "currentColor" : props.won ? "#5cb8ff" : "var(--lock)");
    const shade = () =>
        props.plain ? "color-mix(in srgb, currentColor, #000 22%)" : props.won ? "#2a86cc" : GRAY_SHADE;

    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
                d="M6 5H3.6v2.2A4.3 4.3 0 0 0 7.6 11.5M18 5h2.4v2.2a4.3 4.3 0 0 1-4 4.3"
                fill="none"
                stroke={shade()}
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
            />
            <path d="M10.4 13h3.2v5h-3.2Z" fill={shade()} />
            <path
                d="M7 21.8a1 1 0 0 1-1-1c0-2 1.3-3.3 3.2-3.3h5.6c1.9 0 3.2 1.3 3.2 3.3a1 1 0 0 1-1 1Z"
                fill={face()}
            />
            <path
                d="M6.6 1.8h10.8a1 1 0 0 1 1 1v5.4c0 4-2.7 6.6-6.4 6.6S5.6 12.2 5.6 8.2V2.8a1 1 0 0 1 1-1Z"
                fill={face()}
            />
        </svg>
    );
};
