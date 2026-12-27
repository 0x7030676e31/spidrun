import { describe, expect, test } from "vitest";

import {
    buyOf,
    canBuy,
    type Entry,
    FIRST_WORN,
    featProgress,
    ITEMS,
    type Item,
    itemOf,
    ledgerOf,
    ownedOf,
    unownedOf,
    WORN_SLOTS,
    wearable,
} from "../src";

const NOTHING = { learned: 0, best: 0, days: 0, level: 1, rank: 0 };
const EMPTY = ledgerOf([]);
const gave = (...items: string[]): Entry => ({ id: "open:one", kind: "claim", coins: 0, items });

describe("what there is to wear", () => {
    test("every item is bought, earned or there from the start, never two of these", () => {
        expect(new Set(ITEMS.map(({ id }) => id)).size).toBe(ITEMS.length);

        for (const item of ITEMS) {
            const isFirst = Object.values(FIRST_WORN).includes(item.id);
            expect([isFirst, "price" in item, "from" in item].filter(Boolean)).toHaveLength(1);
        }
    });

    test("whatever asks for a feat too has a price, and all of the shop comes to 92,625", () => {
        const all: readonly Item[] = ITEMS;

        expect(all.filter(({ needs }) => needs).map(({ id }) => id)).toEqual([
            "halo",
            "keys-rainbow",
            "digits-neon",
            "path-space",
        ]);
        expect(all.every(({ needs, price }) => !needs || price !== undefined)).toBe(true);
        expect(all.reduce((sum, { price = 0 }) => sum + price, 0)).toBe(92_625);
    });

    test("a headband and a keypad are there from the start", () => {
        expect([...ownedOf(EMPTY, NOTHING)]).toEqual(["band-green", "keys-slate"]);
        expect(WORN_SLOTS.filter((slot) => FIRST_WORN[slot] !== null)).toEqual(["band", "keys"]);
    });

    test("bought or out of a chest, it is the player's, and what this app doesn't know is not", () => {
        const owned = ownedOf(ledgerOf([buyOf("cap"), gave("wear:bow", "wear:jetpack")]), NOTHING);

        expect(owned.has("cap")).toBe(true);
        expect(owned.has("bow")).toBe(true);
        expect(owned.size).toBe(4);
    });

    test("some are only earned", () => {
        const owned = ownedOf(EMPTY, { ...NOTHING, learned: 10, best: 4999, days: 99 });

        expect(owned.has("grad")).toBe(true);
        expect(owned.has("crown")).toBe(false);
        expect(owned.has("band-pink")).toBe(true);
        expect(owned.has("band-violet")).toBe(false);
        expect(ownedOf(EMPTY, { ...NOTHING, best: 5000 }).has("crown")).toBe(true);
    });
});

describe("buying", () => {
    const none = ownedOf(EMPTY, NOTHING);

    test("costs the price once", () => {
        expect(buyOf("cap")).toEqual({ id: "buy:cap", kind: "buy", coins: -150, items: ["wear:cap"] });
        expect(canBuy("cap", none, 150, NOTHING)).toBe(true);
        expect(canBuy("cap", none, 149, NOTHING)).toBe(false);
        expect(canBuy("cap", new Set(["cap"]), 150, NOTHING)).toBe(false);
    });

    test("what is earned can't be bought", () => {
        expect(canBuy("crown", none, 1_000_000, NOTHING)).toBe(false);
        expect(() => buyOf("crown")).toThrow();
    });

    test.each([
        ["halo", { learned: 25 }, { learned: 24 }],
        ["path-space", { level: 50 }, { level: 49 }],
        ["keys-rainbow", { rank: 2 }, { rank: 1 }],
        ["digits-neon", { best: 200 }, { best: 199 }],
    ] as const)("%s asks for a feat as well", (id, enough, tooLittle) => {
        expect(canBuy(id, none, 10_000, { ...NOTHING, ...enough })).toBe(true);
        expect(canBuy(id, none, 10_000, { ...NOTHING, ...tooLittle })).toBe(false);
        expect(canBuy(id, none, 100, { ...NOTHING, ...enough })).toBe(false);
    });

    test("says how far a feat is, and never further than all of it", () => {
        const feat = { kind: "chunks", count: 25 } as const;

        expect(featProgress(feat, { ...NOTHING, learned: 23 })).toEqual({ now: 23, of: 25 });
        expect(featProgress(feat, { ...NOTHING, learned: 80 })).toEqual({ now: 25, of: 25 });
    });
});

describe("chests only hold", () => {
    test("what can be bought and isn't there yet", () => {
        const left = unownedOf(ledgerOf([buyOf("cap"), gave("wear:bow")]));

        expect(left).toContain("wizard");
        expect(left).toContain("keys-gold");

        for (const id of ["cap", "bow", "crown", "grad", "band-pink", "band-green", "keys-slate"]) {
            expect(left).not.toContain(id);
        }
    });

    test("nothing that asks for a feat", () => {
        const left = unownedOf(EMPTY);

        for (const id of ["halo", "path-space", "keys-rainbow", "digits-neon"]) {
            expect(left).not.toContain(id);
        }
    });
});

test("only the player's own things are worn, each in its place", () => {
    const worn = { ...FIRST_WORN, head: "cap", eyes: "glasses", band: "band-pink" } as const;

    expect(wearable(worn, new Set(["glasses", "band-green"]))).toEqual({ ...FIRST_WORN, eyes: "glasses" });
    expect(itemOf("glasses").slot).toBe("eyes");
});

test("the headband can be off, but the keys keep a color", () => {
    const owned = ownedOf(EMPTY, NOTHING);

    expect(wearable({ ...FIRST_WORN, band: null, keys: null }, owned)).toEqual({ ...FIRST_WORN, band: null });
    expect(wearable({ ...FIRST_WORN, band: "band-pink" }, owned)).toEqual(FIRST_WORN);
});
