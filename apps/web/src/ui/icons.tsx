import type { JSX } from "solid-js";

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

export const TimerIcon = () => (
    <Stroke>
        <path d="M10 2h4M12 14l3-3" />
        <circle cx="12" cy="14" r="8" />
    </Stroke>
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

/** Gray until the day is done, like the count next to it. */
export const FlameIcon = (props: { lit: boolean }) => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <g transform="translate(.9 .7) scale(.925)" stroke-width="1.2" stroke-linejoin="round">
            <path
                d="M13.2 1.5C13.5 5 15.7 6.8 17.5 8.9 19.3 11 20.6 12.9 20.6 15.3A8.6 8.6 0 0 1 3.4 15.3C3.4 12.3 4.6 10 6.2 8 7.2 9.6 8 10.3 9.2 10.5 8.8 6.8 10.3 3.7 13.2 1.5Z"
                fill={props.lit ? "#ff9600" : "var(--lock)"}
                stroke={props.lit ? "#ff9600" : "var(--lock)"}
            />
            <path
                d="M12.3 11.8C12.8 13.7 16.2 14.7 16.2 17.6A4.2 4.2 0 0 1 7.8 17.6C7.8 15.2 10.6 14.3 12.3 11.8Z"
                fill={props.lit ? "#ffd43b" : "var(--lock-ink)"}
                stroke={props.lit ? "#ffd43b" : "var(--lock-ink)"}
            />
        </g>
    </svg>
);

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

/** Gray until there is a best run. */
export const TrophyIcon = (props: { won: boolean }) => {
    const face = () => (props.won ? "#5cb8ff" : "var(--lock)");
    const shade = () => (props.won ? "#2a86cc" : "var(--lock-ink)");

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
