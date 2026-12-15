import { MAX_FREEZES } from "../days/days";
import type { RunRecord } from "../run/types";
import type { Profile } from "../settings/profile";
import type { DayKey } from "../util/day";
import { levelOf, levelUpDecimals, xpOf } from "./level";
import { masteryDecimals, masteryPoints } from "./mastery";
import { masteryChestBalance } from "./masteryChests";
import { chestDecimals } from "./quests";

export type LookId = "cap" | "headphones" | "glasses" | "crown";
export type ShopItem = "freeze" | `look:${LookId}`;

export interface Purchase {
    day: DayKey;
    item: ShopItem;
    /** What was paid, so a later price change never changes the balance. */
    price: number;
}

/** An opened quest chest: the quest's slot (0-2) on that day, and what it paid. */
export interface ChestClaim {
    day: DayKey;
    quest: number;
    decimals: number;
}

export const LOOKS: readonly { id: LookId; price: number }[] = [
    { id: "cap", price: 150 },
    { id: "headphones", price: 300 },
    { id: "glasses", price: 300 },
    { id: "crown", price: 1000 },
];
export const LOOK_IDS: readonly LookId[] = LOOKS.map((look) => look.id);
export const SHOP_ITEMS: readonly ShopItem[] = ["freeze", ...LOOK_IDS.map((id) => `look:${id}` as const)];

const FREEZE_BASE_PRICE = 100;

/** Earned from the log and the opened chests, less what was spent. Never stored. */
export function decimalsBalance(runs: readonly RunRecord[], profile: Profile): number {
    const levels = levelUpDecimals(levelOf(xpOf(runs)).level);
    const points = masteryPoints(runs);
    const mastery = masteryDecimals(points) + masteryChestBalance(points, profile.masteryClaims);
    // Keyed by day and slot, so a claim that got written twice pays once.
    const paid = new Map(profile.claims.map((claim) => [`${claim.day}:${claim.quest}`, claim.decimals]));
    const chests = [...paid.values()].reduce((sum, decimals) => sum + decimals, 0);
    const spent = profile.purchases.reduce((sum, p) => sum + p.price, 0);

    return levels + mastery + chests - spent;
}

export function freezeOffer(o: {
    held: number;
    balance: number;
    today: DayKey;
    purchases: readonly Purchase[];
}): { price: number; ok: boolean; reason?: "cap" | "today" | "funds" } {
    const price = FREEZE_BASE_PRICE * (o.held + 1);

    if (o.held >= MAX_FREEZES) {
        return { price, ok: false, reason: "cap" };
    }

    if (o.purchases.some((p) => p.item === "freeze" && p.day === o.today)) {
        return { price, ok: false, reason: "today" };
    }

    if (o.balance < price) {
        return { price, ok: false, reason: "funds" };
    }

    return { price, ok: true };
}

/** The profile patch that buys a freeze, or null when the offer isn't open. */
export function buyFreeze(
    profile: Profile,
    o: { held: number; balance: number; today: DayKey },
): Pick<Profile, "purchases"> | null {
    const offer = freezeOffer({ ...o, purchases: profile.purchases });

    return offer.ok
        ? { purchases: [...profile.purchases, { day: o.today, item: "freeze", price: offer.price }] }
        : null;
}

export function ownsLook(profile: Profile, id: LookId): boolean {
    return profile.purchases.some((p) => p.item === `look:${id}`);
}

/** The profile patch that buys a look and puts it on, or null when owned already or too dear. */
export function buyLook(
    profile: Profile,
    id: LookId,
    o: { balance: number; today: DayKey },
): Pick<Profile, "purchases" | "look"> | null {
    const price = LOOKS.find((look) => look.id === id)?.price ?? Number.POSITIVE_INFINITY;

    if (ownsLook(profile, id) || o.balance < price) {
        return null;
    }

    return { purchases: [...profile.purchases, { day: o.today, item: `look:${id}`, price }], look: id };
}

/** One entry per freeze bought, on its day, for the streak. */
export function boughtFreezeDays(profile: Profile): DayKey[] {
    return profile.purchases.filter((p) => p.item === "freeze").map((p) => p.day);
}

export function chestClaimed(profile: Profile, day: DayKey, slot: number): boolean {
    return profile.claims.some((claim) => claim.day === day && claim.quest === slot);
}

/** The profile patch that records an opened chest, or null when it was opened already. */
export function claimChest(profile: Profile, day: DayKey, slot: number): Pick<Profile, "claims"> | null {
    return chestClaimed(profile, day, slot)
        ? null
        : { claims: [...profile.claims, { day, quest: slot, decimals: chestDecimals(day, slot) }] };
}
