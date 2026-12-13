import type { BadgeFrame } from "@spidrun/core";

// Shared with the Android widgets, which get a generated copy: run `bun run gen:widget-art` after a change.

/** One colour per band, ten bands to a hundred levels: bronze through gold. */
export const BANDS = [
    "#c98a4b",
    "#8cb4c5",
    "#58cc02",
    "#2fc4b2",
    "#4aa3ff",
    "#7b8cff",
    "#a77bff",
    "#e06bd6",
    "#ff5d5d",
    "#ffc21a",
] as const;

/** Silhouettes in a 64-unit box, centred on 32,32. */
export const FRAMES: Record<BadgeFrame, string> = {
    circle: "M32 4a28 28 0 1 1 0 56a28 28 0 1 1 0-56z",
    shield: "M32 3 56 11v20c0 15-10 25-24 30C18 56 8 46 8 31V11z",
    hexagon: "M32 3 57 17.5v29L32 61 7 46.5v-29z",
    star: "M32 2l7.6 12.6L54 10l-4.6 14.4L62 32l-12.6 7.6L54 54l-14.4-4.6L32 62l-7.6-12.6L10 54l4.6-14.4L2 32l12.6-7.6L10 10l14.4 4.6z",
    crest: "M32 2 44 10h14v16c0 18-12 30-26 36C18 56 6 44 6 26V10h14z",
};

/** Gem spots on the rim, under the level number. */
export const GEM_X = [24, 32, 40] as const;
