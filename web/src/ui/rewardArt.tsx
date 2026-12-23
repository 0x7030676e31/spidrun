import { type Boost, type Doubles, doublesOf } from "@spidrun/core";

export const BOOST_COLOR: Record<Doubles, string> = { xp: "#58cc02", coin: "#ffc21a" };

/** A streak freeze: a block of ice. */
export const FreezeArt = () => (
    <svg viewBox="0 0 40 44" aria-hidden="true">
        <path
            d="M11 2h18a10 10 0 0 1 10 10v14c0 3-1 5-2.5 5.5C36 35 35 37.5 34 37.5s-2-2-2.6-4.5h-4.9C25.7 38 24.5 42 23 42s-2.7-4-3.5-9h-7C11.8 37 10.5 39.5 9 39.5S5.5 36.5 4.5 32C2.5 31.5 1 29.5 1 26V12A10 10 0 0 1 11 2z"
            fill="#2a94d3"
        />
        <path
            d="M11 2h18a10 10 0 0 1 10 10v10.5c0 3-1 5-2.5 5.5C36 31 35 33.5 34 33.5s-2-2-2.6-4.5h-4.9C25.7 34 24.5 38 23 38s-2.7-4-3.5-9h-7C11.8 33 10.5 35.5 9 35.5S5.5 32.5 4.5 28C2.5 27.5 1 25.5 1 22V12A10 10 0 0 1 11 2z"
            fill="#66c9fb"
        />
        <path d="M6 14a7 7 0 0 1 7-7h5L6 19zM6 23.5L22.5 7h4L6 27.5z" fill="#d2f1ff" />
    </svg>
);

/** Half full for 15 minutes and full for 30. */
const JUICE = {
    half: {
        shade: "M8.7 29.5c5-2.6 9.5 2.2 15.3 0s10.3-2 15.3-.2c2.7 11.2-4.3 17.7-15.3 17.7S6.2 41 8.7 29.5z",
        face: "M8.7 29.5c5-2.6 9.5 2.2 15.3 0s10.3-2 15.3-.2c2.5 9.7-4.3 15-15.3 15S6.2 40 8.7 29.5z",
    },
    full: {
        shade: "M16 21.5c2.7-1.4 5.3 1 8 0s5.3-1.2 8-.1c5.2 2.5 8 7.3 8 12.6 0 8.5-7 12.7-16 12.7S8 42.5 8 34c0-5.3 2.8-10 8-12.5z",
        face: "M16 21.5c2.7-1.4 5.3 1 8 0s5.3-1.2 8-.1c5.2 2.5 8 7.3 8 12.1 0 7.4-7 10.8-16 10.8S8 41 8 33.5c0-4.8 2.8-9.5 8-12z",
    },
} as const;

/** A flask with what it doubles inside. Its parts are named, so it can be opened. */
export function BoostArt(props: { boost: Boost }) {
    const isXp = () => props.boost.startsWith("xp");
    const isFull = () => props.boost.endsWith("30");
    const juice = () => JUICE[isFull() ? "full" : "half"];

    return (
        <svg viewBox="0 0 48 52" aria-hidden="true">
            <path
                d="M18 8h12v9.5C38 20 43 26.5 43 34c0 9.5-8 15.5-19 15.5S5 43.5 5 34c0-7.5 5-14 13-16.5z"
                fill="#8fa3af"
                fill-opacity="0.34"
            />
            <g data-part="juice">
                <path d={juice().shade} fill={isXp() ? "#3f9a00" : "#d28a00"} />
                <path d={juice().face} fill={BOOST_COLOR[doublesOf(props.boost)]} />
            </g>
            <path
                d="M11.5 27c1.3-2.8 3.5-4.8 6.5-6"
                fill="none"
                stroke="#fff"
                stroke-opacity="0.55"
                stroke-width="2.6"
                stroke-linecap="round"
            />
            <g data-part="sign">
                <g
                    transform={
                        isFull()
                            ? "translate(2.6 2.6) scale(0.89)"
                            : `translate(7.4 ${isXp() ? 14.4 : 12.9}) scale(0.69)`
                    }
                >
                    {isXp() ? (
                        <path d="M25.8 23.5L17 35.5h6l-1.6 8.5L31 31.5h-6.2z" fill="#fff" />
                    ) : (
                        <path
                            d="M16.5 30q7.5-1.6 15.5 0M20.8 29.7l-1.2 11M28 29.7v8.8q.1 2 2.4 1.7"
                            fill="none"
                            stroke="#fff"
                            stroke-width="3"
                            stroke-linecap="round"
                        />
                    )}
                </g>
            </g>
            <g data-part="cork">
                <rect x="15.5" y="2" width="17" height="8" rx="3.2" fill="#b9793f" />
                <rect x="15.5" y="2" width="17" height="4.4" rx="2.2" fill="#d99a5b" />
            </g>
        </svg>
    );
}
