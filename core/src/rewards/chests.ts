import type { DayKey } from "../util/day";
import { freezeDay, freezeItem } from "./freezes";
import type { Entry, Ledger } from "./ledger";
import { findItem, type ItemId, itemOf, wearItem, wornIn } from "./wardrobe";

/** From the plainest to the best. */
export const TIERS = ["plain", "silver", "gold", "prism", "crown"] as const;
export type Tier = (typeof TIERS)[number];

export const BOOSTS = ["xp15", "xp30", "coin15", "coin30"] as const;
/** What it doubles, and for how many minutes. */
export type Boost = (typeof BOOSTS)[number];

/** What can be in a chest besides coins. */
export type Extra = { kind: "freeze" } | { kind: "boost"; boost: Boost } | { kind: "wear"; item: ItemId };

/** One chest waiting to be opened. */
export interface Chest {
    id: string;
    tier: Tier;
}

/** How opening a chest turns out. Decided once, before its first tap shows anything. */
export interface Roll {
    /** Whether each tap makes it one better. */
    ups: readonly boolean[];
    coins: number;
    extras: readonly Extra[];
}

export const TAPS = 3;

const UP_CHANCE = 0.2;
/** No tap makes a chest better than this one. */
const TOP = TIERS.indexOf("prism");
const COINS: Record<Tier, number> = { plain: 25, silver: 45, gold: 90, prism: 180, crown: 500 };
/** How often there is something more in it. */
const EXTRA_CHANCE: Record<Tier, number> = { plain: 0.1, silver: 0.2, gold: 0.35, prism: 0.6, crown: 1 };
/** The price of the best thing to wear it can hold, or chests would empty the shop. */
const BEST_ITEM: Record<Tier, number> = {
    plain: 300,
    silver: 600,
    gold: 1500,
    prism: 2500,
    crown: Number.POSITIVE_INFINITY,
};
const CROWN_EXTRAS = 2;
const WEIGHT = { freeze: 30, xp: 30, coin: 20, wear: 20 } as const;

/** What a chest of `tier` is after its first `taps`. */
export function tierAfter(tier: Tier, { ups }: Pick<Roll, "ups">, taps: number = TAPS): Tier {
    return TIERS[TIERS.indexOf(tier) + ups.slice(0, taps).filter(Boolean).length] ?? tier;
}

export interface Belongings {
    /** The more there are, the rarer the next one. */
    freezes: number;
    /** What there is to wear that the player doesn't have. */
    unowned: readonly ItemId[];
}

function rollExtra(end: Tier, { freezes, unowned }: Belongings, random: () => number): Extra {
    const minutes = TIERS.indexOf(end) >= TIERS.indexOf("gold") ? 30 : 15;
    const choices: [Extra, number][] = [
        [{ kind: "freeze" }, WEIGHT.freeze / (1 + freezes)],
        [{ kind: "boost", boost: `coin${minutes}` }, WEIGHT.coin],
        [{ kind: "boost", boost: `xp${minutes}` }, WEIGHT.xp],
    ];
    const fitting = unowned.filter((item) => (itemOf(item).price ?? 0) <= BEST_ITEM[end]);
    const item = fitting[Math.floor(random() * fitting.length)];

    if (item !== undefined) {
        choices.push([{ kind: "wear", item }, WEIGHT.wear]);
    }

    let at = random() * choices.reduce((sum, [, weight]) => sum + weight, 0);

    for (const [extra, weight] of choices) {
        at -= weight;

        if (at < 0) {
            return extra;
        }
    }

    return { kind: "boost", boost: `xp${minutes}` };
}

/** `random` gives numbers from 0 up to 1. */
export function rollChest(tier: Tier, belongings: Belongings, random: () => number): Roll {
    let at = TIERS.indexOf(tier);
    const ups = Array.from({ length: TAPS }, () => {
        const isBetter = random() < UP_CHANCE && at < TOP;
        at += isBetter ? 1 : 0;

        return isBetter;
    });
    const end = TIERS[at] ?? tier;
    const more = random() < EXTRA_CHANCE[end] ? (tier === "crown" ? CROWN_EXTRAS : 1) : 0;
    const extras: Extra[] = [];
    let { unowned } = belongings;

    for (let i = 0; i < more; i++) {
        const extra = rollExtra(end, { ...belongings, unowned }, random);
        extras.push(extra);
        unowned = extra.kind === "wear" ? unowned.filter((item) => item !== extra.item) : unowned;
    }

    return { ups, coins: COINS[end], extras };
}

const OPENED = "open:";
const UPS = "ups:";

const packExtra = (extra: Extra, day: DayKey): string =>
    extra.kind === "freeze" ? freezeItem(day) : extra.kind === "boost" ? extra.boost : wearItem(extra.item);

export function readExtra(item: string): Extra | null {
    const boost = BOOSTS.find((one) => one === item);

    if (boost) {
        return { kind: "boost", boost };
    }

    if (freezeDay(item) !== null) {
        return { kind: "freeze" };
    }

    const worn = findItem(wornIn(item));

    return worn && { kind: "wear", item: worn.id };
}

export const openingId = (chest: Pick<Chest, "id">): string => OPENED + chest.id;

/** `day` is when it is opened. */
export function openingOf(chest: Chest, { ups, coins, extras }: Roll, day: DayKey): Entry {
    return {
        id: openingId(chest),
        kind: "claim",
        coins,
        items: [UPS + ups.map(Number).join(""), ...extras.map((extra) => packExtra(extra, day))],
    };
}

/** How a chest that was opened turned out. */
export function rollOf({ coins, items }: Entry): Roll {
    const taps = items.find((item) => item.startsWith(UPS))?.slice(UPS.length) ?? "";

    return {
        ups: Array.from({ length: TAPS }, (_, i) => taps[i] === "1"),
        coins,
        extras: items.flatMap((item) => readExtra(item) ?? []),
    };
}

const GIVES = "chest:";

export const chestItem = (tier: Tier): string => GIVES + tier;

/** The chests of one reward. Their ids follow from its own, so a reward given twice is still the same chests. */
export function chestsFrom(id: string, tiers: readonly Tier[]): Chest[] {
    return tiers.map((tier, i) => ({ id: i === 0 ? id : `${id}:${i + 1}`, tier }));
}

/** The chests that were claimed, opened or not. */
export function claimedChests(ledger: Ledger): Chest[] {
    return [...ledger.values()].flatMap(({ id, items }) =>
        chestsFrom(
            id,
            items.flatMap((item) => TIERS.find((tier) => chestItem(tier) === item) ?? []),
        ),
    );
}
