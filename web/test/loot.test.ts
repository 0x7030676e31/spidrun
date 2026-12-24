import { expect, test } from "vitest";

import { freezesAt } from "../src/screens/chests/LootTiles";
import type { Loot } from "../src/screens/chests/loot";

test("each freeze says how many there are with it, not how many there are in the end", () => {
    const freeze: Loot = { kind: "freeze", many: 1 };
    const loot: Loot[] = [
        { kind: "coins", coins: 40 },
        freeze,
        { kind: "boost", boost: "xp15", many: 1 },
        freeze,
    ];

    expect(freezesAt(loot, 1, 3)).toBe(2);
    expect(freezesAt(loot, 3, 3)).toBe(3);
});
