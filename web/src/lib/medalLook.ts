import { type ChunkMedal, type MedalId, medalAfter, medalRank } from "@spidrun/core";
import type { JSX } from "solid-js";

import { count } from "./format";

export const MEDAL_NAMES: Record<MedalId, string> = {
    bronze: "Bronze",
    silver: "Silver",
    gold: "Gold",
    emerald: "Emerald",
    diamond: "Diamond",
    amethyst: "Amethyst",
    ruby: "Ruby",
    sapphire: "Sapphire",
    crown: "Crown",
};

/** The rim of a chunk with the medal, and the darker edge under it. */
const METAL: Record<MedalId, readonly [rim: string, edge: string]> = {
    bronze: ["#e0955a", "#a65d2b"],
    silver: ["#dfe9ef", "#8fa3af"],
    gold: ["#ffc21a", "#cf8a00"],
    emerald: ["#35d89f", "#128a63"],
    diamond: ["#86dcfa", "#3a9fd0"],
    amethyst: ["#b878f7", "#7736c0"],
    ruby: ["#f7506a", "#a81f39"],
    sapphire: ["#4f86ff", "#2049b8"],
    crown: ["#ffc21a", "#cf8a00"],
};

export const metalOf = (medal: MedalId): readonly [rim: string, edge: string] => METAL[medal];

/** Glows on the path, and light drifts off it. */
export const isBright = (medal: MedalId): boolean => medalRank(medal) >= medalRank("gold");

export const metalStyle = (medal: MedalId): JSX.CSSProperties => ({
    "--rim": METAL[medal][0],
    "--rim-edge": METAL[medal][1],
    "--glow": `${5 + medalRank(medal)}px`,
});

/** "1,200 XP to Gold", or all of it once there is nothing more to reach. */
export function xpWords({ xp, medal }: ChunkMedal): string {
    const next = medalAfter(medal);

    return next ? `${count(next.at - xp)} XP to ${MEDAL_NAMES[next.id]}` : `${count(xp)} XP`;
}

/** How far to the next medal, from 0 to 1. */
export function xpShare({ xp, medal }: ChunkMedal): number {
    const next = medalAfter(medal);

    return next ? xp / next.at : 1;
}
