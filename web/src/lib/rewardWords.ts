import { type Boost, type Feat, type ItemId, MEDALS, type Slot, type Tier } from "@spidrun/core";

import { count } from "./format";
import { MEDAL_NAMES } from "./medalLook";

export const TIER_NAMES: Record<Tier, string> = {
    plain: "Plain",
    silver: "Silver",
    gold: "Gold",
    prism: "Prism",
    crown: "Crown",
};

/** "Silver chest", or "3 Silver chests". */
export const chestName = (tier: Tier, many = 1): string =>
    many === 1 ? `${TIER_NAMES[tier]} chest` : `${count(many)} ${TIER_NAMES[tier]} chests`;

export const chestCount = (many: number): string => `${count(many)} ${many === 1 ? "chest" : "chests"}`;

export const boosterCount = (many: number): string => `${count(many)} ${many === 1 ? "booster" : "boosters"}`;

export const boostName = (boost: Boost): string => (boost.startsWith("xp") ? "Double XP" : "Double decimals");
export const boostMinutes = (boost: Boost): number => Number(boost.slice(-2));

export const SLOT_NAMES: Record<Slot, string> = {
    head: "Hats",
    eyes: "Glasses",
    neck: "Neck",
    paw: "Paw",
    band: "Band",
    keys: "Keys",
    shape: "Shape",
    digits: "Digits",
    path: "Path",
    share: "Share",
};

export const ITEM_NAMES: Record<ItemId, string> = {
    cap: "Cap",
    beanie: "Beanie",
    phones: "Headphones",
    flower: "Flower",
    pirate: "Pirate hat",
    tophat: "Top hat",
    wizard: "Wizard hat",
    halo: "Halo",
    grad: "Graduation cap",
    crown: "Crown",
    glasses: "Glasses",
    stars: "Star glasses",
    shades: "Sunglasses",
    monocle: "Monocle",
    bow: "Bow tie",
    scarf: "Scarf",
    chain: "Pi chain",
    cape: "Cape",
    pencil: "Pencil",
    balloon: "Balloon",
    pie: "Slice of pie",
    "band-green": "Green headband",
    "band-red-hot": "Red headband",
    "band-pink": "Pink headband",
    "band-violet": "Violet headband",
    "band-blue": "Blue headband",
    "band-rainbow": "Rainbow headband",
    "keys-slate": "Slate keypad",
    "keys-ocean": "Ocean keypad",
    "keys-berry": "Berry keypad",
    "keys-gold": "Gold keypad",
    "keys-sunset": "Sunset keypad",
    "keys-night": "Night keypad",
    "keys-rainbow": "Rainbow keypad",
    "shape-round": "Round keys",
    "shape-square": "Square keys",
    "shape-arcade": "Arcade keys",
    "digits-typewriter": "Typewriter digits",
    "digits-chalk": "Chalk digits",
    "digits-calculator": "Calculator digits",
    "digits-neon": "Neon digits",
    "path-meadow": "Meadow path",
    "path-beach": "Beach path",
    "path-city": "City path",
    "path-space": "Space path",
    "share-paper": "Paper picture",
    "share-blueprint": "Blueprint picture",
    "share-aurora": "Aurora picture",
    "share-frame": "Gold frame",
};

/** What has to be done first. */
export function featWords(feat: Feat): string {
    switch (feat.kind) {
        case "chunks":
            return `Learn ${count(feat.count)} chunks`;
        case "run":
            return `Reach ${count(feat.digits)} digits in one run`;
        case "streak":
            return feat.days === 365 ? "Keep a streak for a year" : `Keep a ${count(feat.days)}-day streak`;
        case "level":
            return `Reach level ${count(feat.level)}`;
        case "medal":
            return `Get a ${MEDAL_NAMES[MEDALS[feat.rank]?.id ?? "bronze"]} medal`;
    }
}
