import type { Tier } from "@spidrun/core";
import { Show } from "solid-js";

/** The parts of a chest in SVG path data, 120 wide and 100 tall. */
export const CHEST_PATHS = {
    lid: "M10 48Q10 19 33 19H87Q110 19 110 48Q110 53 105 53H15Q10 53 10 48",
    bands: "M22 53Q22 28 32 19H43Q33 30 33 53M87 53Q87 30 77 19H88Q98 28 98 53",
    crown: "M45 24L43 9Q43 5 47 8L54 13L58 5Q60 1 62 5L66 13L73 8Q77 5 77 9L75 24Z",
    wings: "M49 49L29 45Q28 54 41 56H35Q37 63 50 62H70Q83 63 85 56H79Q92 54 91 45L71 49Z",
    /** Around 0, 0. */
    star: "M-2-7Q0-12 2-7L4-3 9-2Q12-1 9 2L5 5 6 9Q6 12 3 10L0 8 -4 10Q-7 12-6 8L-5 5 -9 1Q-12-2-8-3L-4-3Z",
    rivets: "M40 77h19m9 0h8M18 67h3m78 0h3",
} as const;

export interface ChestColors {
    edge: string;
    body: string;
    band: string;
    lid: string;
    star: string;
}

export const CHEST_COLORS: Record<Tier, ChestColors> = {
    plain: { edge: "#ab4825", body: "#df783b", band: "#ffcc7b", lid: "#ff9e4e", star: "#ffcf33" },
    silver: { edge: "#506e86", body: "#80a1b6", band: "#ecfaff", lid: "#b8d1df", star: "#fff2ab" },
    gold: { edge: "#bd640d", body: "#eb9019", band: "#ffec93", lid: "#ffc21a", star: "#fff6b8" },
    prism: { edge: "#6537b5", body: "#8e58e4", band: "#e1caff", lid: "#b184ff", star: "#6bead9" },
    crown: { edge: "#9b2643", body: "#de4056", band: "#ffcf36", lid: "#ff6372", star: "#ffdb44" },
};

export const CROWN = { gold: "#ffce32", rim: "#df8305" } as const;

/** A closed chest. */
export function ChestArt(props: { tier: Tier }) {
    const color = () => CHEST_COLORS[props.tier];

    return (
        <svg viewBox="4 0 112 92" aria-hidden="true">
            <rect x="14" y="32" width="92" height="57" rx="15" fill={color().edge} />
            <rect x="14" y="32" width="92" height="51" rx="15" fill={color().body} />
            <rect x="14" y="42" width="92" height="15" rx="4" fill={color().edge} />
            <path d="M24 56h9v27h-9zM87 56h9v27h-9z" fill={color().band} />
            <path
                d={CHEST_PATHS.rivets}
                stroke={color().edge}
                stroke-width="2"
                stroke-linecap="round"
                opacity="0.4"
            />
            <path d={CHEST_PATHS.lid} fill={color().lid} />
            <path d={CHEST_PATHS.bands} fill={color().band} />
            <Show when={props.tier === "crown"}>
                <path d={CHEST_PATHS.crown} fill={CROWN.gold} />
                <rect x="44" y="21" width="32" height="5" rx="2" fill={CROWN.rim} />
            </Show>
            <path d={CHEST_PATHS.wings} fill={color().star} />
            <circle cx="60" cy="56" r="16" fill={color().edge} />
            <circle cx="60" cy="53" r="16" fill={color().star} />
            <path d={CHEST_PATHS.star} transform="translate(60 52) scale(0.9)" fill={color().edge} />
        </svg>
    );
}
