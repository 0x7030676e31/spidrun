import { describe, expect, test } from "vitest";

import {
    buyOf,
    canBuy,
    type Entry,
    FIRST_WORN,
    ITEMS,
    itemOf,
    ledgerOf,
    ownedOf,
    SLOTS,
    unownedOf,
    wearable,
} from "../src";

const NOTHING = { ledger: ledgerOf([]), learned: 0, best: 0, days: 0 };
const gave = (...items: string[]): Entry => ({ id: "open:one", kind: "claim", coins: 0, items });

describe("what there is to wear", () => {
    test("every item is bought, earned or there from the start, never two of these", () => {
        expect(new Set(ITEMS.map(({ id }) => id)).size).toBe(ITEMS.length);

        for (const item of ITEMS) {
            const isFirst = Object.values(FIRST_WORN).includes(item.id);
            expect([isFirst, "price" in item, "from" in item].filter(Boolean)).toHaveLength(1);
        }
    });

    test("a headband and a keypad are always on, and both are there from the start", () => {
        expect([...ownedOf(NOTHING)]).toEqual(["band-green", "keys-slate"]);
        expect(SLOTS.filter((slot) => FIRST_WORN[slot] !== null)).toEqual(["band", "keys"]);
    });

    test("bought or out of a chest, it is the player's, and what this app doesn't know is not", () => {
        const owned = ownedOf({
            ...NOTHING,
            ledger: ledgerOf([buyOf("cap"), gave("wear:bow", "wear:cape")]),
        });

        expect(owned.has("cap")).toBe(true);
        expect(owned.has("bow")).toBe(true);
        expect(owned.size).toBe(4);
    });

    test("some are only earned", () => {
        const owned = ownedOf({ ...NOTHING, learned: 10, best: 4999, days: 99 });

        expect(owned.has("grad")).toBe(true);
        expect(owned.has("crown")).toBe(false);
        expect(owned.has("band-pink")).toBe(true);
        expect(owned.has("band-violet")).toBe(false);
        expect(ownedOf({ ...NOTHING, best: 5000 }).has("crown")).toBe(true);
    });
});

describe("buying", () => {
    test("costs the price once", () => {
        expect(buyOf("cap")).toEqual({ id: "buy:cap", kind: "buy", coins: -400, items: ["wear:cap"] });
        expect(canBuy("cap", ownedOf(NOTHING), 400)).toBe(true);
        expect(canBuy("cap", ownedOf(NOTHING), 399)).toBe(false);
        expect(canBuy("cap", new Set(["cap"]), 400)).toBe(false);
    });

    test("what is earned can't be bought", () => {
        expect(canBuy("crown", ownedOf(NOTHING), 1_000_000)).toBe(false);
        expect(() => buyOf("crown")).toThrow();
    });
});

test("chests only hold what can be bought and isn't there yet", () => {
    const left = unownedOf(ledgerOf([buyOf("cap"), gave("wear:bow")]));

    expect(left).toContain("wizard");
    expect(left).toContain("keys-gold");

    for (const id of ["cap", "bow", "crown", "grad", "band-pink", "band-green", "keys-slate"]) {
        expect(left).not.toContain(id);
    }
});

test("only the player's own things are worn, each in its place", () => {
    const worn = { ...FIRST_WORN, head: "cap", eyes: "glasses", band: "band-pink" } as const;

    expect(wearable(worn, new Set(["glasses", "band-green"]))).toEqual({ ...FIRST_WORN, eyes: "glasses" });
    expect(itemOf("glasses").slot).toBe("eyes");
});
