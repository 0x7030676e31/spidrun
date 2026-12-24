import type { Boost, Feat, ItemId, Slot, Tier } from "@spidrun/core";

import { count } from "./format";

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
    band: "Band",
    keys: "Keypad",
};

export const ITEM_NAMES: Record<ItemId, string> = {
    cap: "Cap",
    beanie: "Beanie",
    phones: "Headphones",
    wizard: "Wizard hat",
    grad: "Graduation cap",
    crown: "Crown",
    glasses: "Glasses",
    shades: "Sunglasses",
    bow: "Bow tie",
    chain: "Pi chain",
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
};

/** What to do for something that can't be bought. */
export function featWords(feat: Feat): string {
    switch (feat.kind) {
        case "chunks":
            return `Learn ${count(feat.count)} chunks`;
        case "run":
            return `Reach ${count(feat.digits)} digits in one run`;
        case "streak":
            return feat.days === 365 ? "Keep a streak for a year" : `Keep a ${count(feat.days)}-day streak`;
    }
}
