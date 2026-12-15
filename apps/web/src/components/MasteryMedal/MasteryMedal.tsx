import { CHEST_TAPS, type RewardTier } from "@spidrun/core";
import { For, type JSX, Show } from "solid-js";

import styles from "./Rewards.module.scss";

const metals = [
    ["#ee995c", "#b76134", "#ffcb8b"],
    ["#c4d5e0", "#7995a6", "#eef9ff"],
    ["#ffc21a", "#cf8000", "#ffed95"],
    ["#37d69c", "#0a9468", "#a6ffdb"],
    ["#58caff", "#218ed0", "#dafaff"],
    ["#b685ff", "#7547c6", "#eedbff"],
    ["#ff657d", "#c03153", "#ffbec6"],
    ["#528afe", "#2d54bc", "#c2eaff"],
    ["#ffca28", "#dc8305", "#fff5af"],
] as const;
const star =
    "M-2-7Q0-12 2-7L4-3 9-2Q12-1 9 2L5 5 6 9Q6 12 3 10L0 8 -4 10Q-7 12-6 8L-5 5 -9 1Q-12-2-8-3L-4-3Z";
export function MasteryMedal(p: { tier: number; size: number }): JSX.Element {
    const metal = () => metals[p.tier] ?? metals[0];
    const crown = () => p.tier === 8;
    return (
        <svg
            aria-hidden="true"
            width={p.size}
            height={p.size}
            viewBox="0 0 72 76"
            style={{ "vertical-align": "middle" }}
        >
            <path
                fill={crown() ? "#c73d57" : p.tier >= 5 ? "#7047cf" : "#2378bd"}
                d="M24 39L14 65Q13 69 17 68L25 65 30 71Q33 74 34 69L40 45Z"
            />
            <path
                fill={crown() ? "#ff6469" : p.tier >= 5 ? "#a384fb" : "#56b2ff"}
                d="M48 39L58 65Q59 69 55 68L47 65 42 71Q39 74 38 69L32 45Z"
            />
            <g transform={crown() ? "translate(0 4)" : undefined}>
                <Show when={p.tier >= 5}>
                    <path
                        d="M21 25L3 22Q0 22 2 28Q4 33 11 34L5 34Q4 40 14 43L20 44ZM51 25L69 22Q72 22 70 28Q68 33 61 34H67Q68 40 58 43L52 44Z"
                        fill={metal()[2]}
                    />
                </Show>
                <circle cx="36" cy="35" r="22" fill={metal()[1]} />
                <circle cx="36" cy="32" r="22" fill={metal()[0]} />
                <circle cx="36" cy="32" r="17.5" fill="none" stroke={metal()[2]} stroke-width="2.5" />
                <path
                    transform="translate(36 32)"
                    d="M-10 -6 Q-9 -8 -5 -8H10M-5 -7Q-5 5 -8 8 M5 -7V4 Q5 9 10 7"
                    fill="none"
                    stroke={metal()[1]}
                    stroke-width="4.7"
                    stroke-linecap="round"
                />
                <Show when={p.tier >= 3 && !crown()}>
                    <path transform="translate(52 17) scale(.6)" d={star} fill={metal()[2]} />
                </Show>
            </g>
            <Show when={crown()}>
                <path
                    d="M22 14L20 5Q20 2 23 4L30 8 34 2Q36-1 38 2L42 8 49 4Q52 2 52 5L50 14Q36 18 22 14"
                    fill="#ffca28"
                />
                <path
                    d="M24 14Q36 11 48 14"
                    fill="none"
                    stroke="#dc8305"
                    stroke-width="3"
                    stroke-linecap="round"
                />
            </Show>
        </svg>
    );
}
export const chestNames = ["Plain", "Silver", "Gold", "Prism", "Crown"] as const;
const materials = [
    ["#df783b", "#ab4825", "#ff9e4e", "#ffcc7b", "#ffcf33"],
    ["#80a1b6", "#506e86", "#b8d1df", "#ecfaff", "#fff2ab"],
    ["#eb9019", "#bd640d", "#ffc21a", "#ffec93", "#fff6b8"],
    ["#8e58e4", "#6537b5", "#b184ff", "#e1caff", "#6bead9"],
    ["#de4056", "#9b2643", "#ff6372", "#ffcf36", "#ffdb44"],
] as const;
export function WingedChest(p: { tier: RewardTier; taps: number; size: number }): JSX.Element {
    const m = () => materials[p.tier];
    const open = () => p.taps === CHEST_TAPS;
    return (
        <Show when={p.taps + 1} keyed>
            {(_tap) => (
                <svg
                    viewBox="0 0 120 100"
                    width={p.size}
                    height={(p.size * 5) / 6}
                    aria-hidden="true"
                    class={styles.art}
                    data-tap={p.taps}
                >
                    <rect x="14" y="32" width="92" height="57" rx="15" fill={m()[1]} />
                    <rect x="14" y="32" width="92" height="51" rx="15" fill={m()[0]} />
                    <rect x="14" y="42" width="92" height="15" rx="4" fill={m()[1]} />
                    <path fill={m()[3]} d="M24 56h9v27h-9zM87 56h9v27h-9z" />
                    <path
                        stroke={m()[1]}
                        opacity=".4"
                        stroke-width="2"
                        stroke-linecap="round"
                        d="M40 77h19m9 0h8M18 67h3m78 0h3"
                    />
                    <g class={styles.lid}>
                        <path
                            fill={m()[2]}
                            d="M10 48Q10 19 33 19H87Q110 19 110 48Q110 53 105 53H15Q10 53 10 48"
                        />
                        <path
                            fill={m()[3]}
                            d="M22 53Q22 28 32 19H43Q33 30 33 53M87 53Q87 30 77 19H88Q98 28 98 53"
                        />
                        <Show when={p.tier === 4}>
                            <path
                                d="M45 24L43 9Q43 5 47 8L54 13L58 5Q60 1 62 5L66 13L73 8Q77 5 77 9L75 24Z"
                                fill="#ffce32"
                            />
                            <rect x="44" y="21" width="32" height="5" rx="2" fill="#df8305" />
                        </Show>
                    </g>
                    <Show when={open()}>
                        <For each={[39, 80, 50, 69, 60]}>
                            {(x, i) => (
                                <g class={styles.coin} style={{ "animation-delay": `${i() * 55}ms` }}>
                                    <circle
                                        cx={x}
                                        cy={i() === 4 ? 33 : 42}
                                        r="9"
                                        fill="#ffcb30"
                                        stroke="#d9850e"
                                        stroke-width="2"
                                    />
                                    <circle cx={x - 3} cy={i() === 4 ? 30 : 39} r="2" fill="#fff3a7" />
                                </g>
                            )}
                        </For>
                    </Show>
                    <g class={styles.latch}>
                        <path
                            fill={m()[4]}
                            d="M49 49L29 45Q28 54 41 56H35Q37 63 50 62H70Q83 63 85 56H79Q92 54 91 45L71 49Z"
                        />
                        <circle cx="60" cy="56" r="16" fill={m()[1]} />
                        <circle cx="60" cy="53" r="16" fill={m()[4]} />
                        <path transform="translate(60 52) scale(.9)" d={star} fill={m()[1]} />
                    </g>
                </svg>
            )}
        </Show>
    );
}
