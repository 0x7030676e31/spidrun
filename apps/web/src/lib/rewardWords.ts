import type { Boost, Tier } from "@spidrun/core";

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
