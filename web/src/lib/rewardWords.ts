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
    bunny: "Bunny ears",
    chef: "Chef's hat",
    cowboy: "Cowboy hat",
    propeller: "Propeller cap",
    glasses: "Glasses",
    stars: "Star glasses",
    shades: "Sunglasses",
    monocle: "Monocle",
    patch: "Eye patch",
    hearts: "Heart glasses",
    goggles: "Goggles",
    threed: "3D glasses",
    snorkel: "Snorkel",
    pixel: "Pixel sunglasses",
    bow: "Bow tie",
    scarf: "Scarf",
    chain: "Pi chain",
    cape: "Cape",
    tie: "Tie",
    bandana: "Bandana",
    lei: "Flower garland",
    bell: "Bell collar",
    ribbon: "Medal on a ribbon",
    wings: "Little wings",
    pencil: "Pencil",
    balloon: "Balloon",
    pie: "Pie",
    cocoa: "Cocoa",
    flag: "Little flag",
    magnifier: "Magnifying glass",
    wand: "Magic wand",
    icecream: "Ice cream",
    lollipop: "Lollipop",
    book: "Book of pi",
    "band-green": "Green headband",
    "band-red-hot": "Red headband",
    "band-pink": "Pink headband",
    "band-violet": "Violet headband",
    "band-blue": "Blue headband",
    "band-rainbow": "Rainbow headband",
    "band-ice": "Ice headband",
    "band-gold": "Gold headband",
    "band-night": "Night headband",
    "keys-slate": "Slate keypad",
    "keys-ocean": "Ocean keypad",
    "keys-berry": "Berry keypad",
    "keys-gold": "Gold keypad",
    "keys-sunset": "Sunset keypad",
    "keys-night": "Night keypad",
    "keys-rainbow": "Rainbow keypad",
    "keys-mint": "Mint keypad",
    "keys-lavender": "Lavender keypad",
    "keys-lava": "Lava keypad",
    "keys-ice": "Ice keypad",
    "shape-round": "Round keys",
    "shape-square": "Square keys",
    "shape-arcade": "Arcade keys",
    "shape-pebble": "Pebble keys",
    "shape-leaf": "Leaf keys",
    "shape-typewriter": "Typewriter keys",
    "shape-honeycomb": "Honeycomb keys",
    "shape-bear": "Bear keys",
    "shape-gem": "Gem keys",
    "digits-typewriter": "Typewriter digits",
    "digits-chalk": "Chalk digits",
    "digits-calculator": "Calculator digits",
    "digits-neon": "Neon digits",
    "digits-pixel": "Pixel digits",
    "digits-bubble": "Balloon digits",
    "digits-stitch": "Cross-stitch digits",
    "digits-paper": "Paper digits",
    "digits-stencil": "Stencil digits",
    "digits-western": "Western digits",
    "digits-deco": "Art deco digits",
    "digits-gothic": "Gothic digits",
    "digits-brush": "Brush digits",
    "path-meadow": "Meadow path",
    "path-beach": "Beach path",
    "path-city": "City path",
    "path-space": "Space path",
    "path-autumn": "Autumn path",
    "path-snow": "Snow path",
    "path-desert": "Desert path",
    "path-volcano": "Volcano path",
    "ink-pink": "Pink picture",
    "ink-red": "Red picture",
    "ink-mint": "Mint picture",
    "ink-gold": "Gold picture",
    "ink-pearl": "Pearl picture",
    "share-paper": "Paper picture",
    "share-blueprint": "Blueprint picture",
    "share-aurora": "Aurora picture",
    "share-frame": "Gold frame",
    "share-notebook": "Notebook picture",
    "share-confetti": "Confetti picture",
    "share-sunset": "Sunset picture",
    "share-waves": "Waves picture",
    "share-stars": "Night sky picture",
};

/** "a Gold medal", or "an Emerald medal". */
function medalName(rank: number): string {
    const name = MEDAL_NAMES[MEDALS[rank]?.id ?? "bronze"];

    return `${/^[AEIOU]/.test(name) ? "an" : "a"} ${name} medal`;
}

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
            return `Get ${medalName(feat.rank)}`;
    }
}

/** What was done for it, after "for". */
export function reachedWords(feat: Feat): string {
    switch (feat.kind) {
        case "chunks":
            return `${count(feat.count)} chunks learned`;
        case "run":
            return `${count(feat.digits)} digits in one run`;
        case "streak":
            return `a ${count(feat.days)}-day streak`;
        case "level":
            return `level ${count(feat.level)}`;
        case "medal":
            return medalName(feat.rank);
    }
}
