import type { Boost, Extra, Roll, Tier } from "@spidrun/core";

/** Something the player got, for showing it. */
export type Loot =
    | { kind: "coins"; coins: number }
    | { kind: "chest"; tier: Tier; many: number }
    | { kind: "freeze"; many: number }
    | { kind: "boost"; boost: Boost; many: number };

function lootOf(extra: Extra): Loot[] {
    switch (extra.kind) {
        case "freeze":
            return [{ kind: "freeze", many: 1 }];
        case "boost":
            return [{ kind: "boost", boost: extra.boost, many: 1 }];
        case "wear":
            // No chest gives these before there is a wardrobe.
            return [];
    }
}

/** What was in a chest, its coins first. */
export const lootIn = ({ coins, extras }: Roll): Loot[] => [
    { kind: "coins", coins },
    ...extras.flatMap(lootOf),
];

const keyOf = (loot: Loot): string =>
    loot.kind === "boost" ? loot.boost : loot.kind === "chest" ? loot.tier : loot.kind;

/** Several rewards put together, so each kind is there once. */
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

    return [...kinds.values()];
}
