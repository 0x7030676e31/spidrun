import {
    type Boost,
    claimedChests,
    type Entry,
    type Extra,
    type ItemId,
    ledgerOf,
    type Roll,
    readExtra,
    TIERS,
    type Tier,
} from "@spidrun/core";

/** Something the player got, for showing it. */
export type Loot =
    | { kind: "coins"; coins: number }
    | { kind: "chest"; tier: Tier; many: number }
    | { kind: "freeze"; many: number }
    | { kind: "boost"; boost: Boost; many: number }
    | { kind: "wear"; item: ItemId; many: number };

function lootOf(extra: Extra): Loot {
    switch (extra.kind) {
        case "freeze":
            return { kind: "freeze", many: 1 };
        case "boost":
            return { kind: "boost", boost: extra.boost, many: 1 };
        case "wear":
            return { kind: "wear", item: extra.item, many: 1 };
    }
}

/** What was in a chest, its coins first. */
export const lootIn = ({ coins, extras }: Roll): Loot[] => [{ kind: "coins", coins }, ...extras.map(lootOf)];

function keyOf(loot: Loot): string {
    switch (loot.kind) {
        case "boost":
            return loot.boost;
        case "chest":
            return loot.tier;
        case "wear":
            return loot.item;
        default:
            return loot.kind;
    }
}

/** Several rewards put together, so each kind is there once, and the coins last. */
export function pooled(all: readonly Loot[]): Loot[] {
    const kinds = new Map<string, Loot>();

    for (const loot of all) {
        const before = kinds.get(keyOf(loot));

        if (before === undefined) {
            kinds.set(keyOf(loot), { ...loot });
        } else if (before.kind === "coins" && loot.kind === "coins") {
            before.coins += loot.coins;
        } else if (before.kind !== "coins" && loot.kind !== "coins") {
            before.many += loot.many;
        }
    }

    return [...kinds.values()].sort((a, b) => Number(a.kind === "coins") - Number(b.kind === "coins"));
}

/** What several entries gave together: chests, then the rest. */
export function lootOfAll(entries: readonly Entry[]): Loot[] {
    const coins = entries.reduce((sum, entry) => sum + entry.coins, 0);

    return pooled([
        ...claimedChests(ledgerOf(entries))
            .sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier))
            .map(({ tier }): Loot => ({ kind: "chest", tier, many: 1 })),
        ...entries.flatMap(({ items }) => items.flatMap((item) => readExtra(item) ?? [])).map(lootOf),
        ...(coins > 0 ? [{ kind: "coins", coins } as const] : []),
    ]);
}
