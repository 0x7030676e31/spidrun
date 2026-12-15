import { describe, expect, it, test } from "vitest";

import {
    MASTERY_TIERS,
    masteryCounts,
    masteryDecimals,
    masteryGains,
    masteryTier,
    pendingMasteryChests,
} from "../src";
import {
    buyFreeze,
    buyLook,
    chestClaimed,
    claimChest,
    decimalsBalance,
    freezeOffer,
    LOOKS,
} from "../src/progression/economy";
import { chestDecimals } from "../src/progression/quests";
import type { RunRecord } from "../src/run/types";
import { defaultProfile, sanitizeProfile } from "../src/settings/profile";

function ranked(digits: number, localDay = "2026-12-14"): RunRecord {
    return {
        mode: "ranked",
        inputStyle: "classic",
        startDigit: 1,
        endPos: digits,
        digits,
        livesLeft: 0,
        durationMs: 1000,
        splits: [],
        mistakes: [],
        chunkTarget: null,
        threshold: 1,
        challengePassed: null,
        localDay,
        createdAt: 0,
    };
}

describe("decimals", () => {
    test("the balance is level-ups plus mastery tiers plus chests, less spending", () => {
        // 300 XP: level 3 (10 + 10); chunks 1-3 at 100 points: no tier yet.
        const runs = [ranked(300)];
        const profile = {
            ...defaultProfile(),
            claims: [{ day: "2026-12-14", quest: 0, decimals: 40 }],
            purchases: [{ day: "2026-12-14", item: "freeze" as const, price: 15 }],
        };

        expect(decimalsBalance(runs, profile)).toBe(20 + 40 - 15);
    });

    test("a chest pays what it paid when opened, and only once", () => {
        const claim = { day: "2026-12-14", quest: 0, decimals: 250 };

        expect(decimalsBalance([], { ...defaultProfile(), claims: [claim, { ...claim }] })).toBe(250);
    });
});

describe("freezes in the shop", () => {
    test("cost 100 times the number held plus one, one a day, never past 7", () => {
        expect(freezeOffer({ held: 0, balance: 100, today: "2026-12-14", purchases: [] })).toEqual({
            price: 100,
            ok: true,
        });
        expect(freezeOffer({ held: 2, balance: 250, today: "2026-12-14", purchases: [] })).toEqual({
            price: 300,
            ok: false,
            reason: "funds",
        });
        expect(
            freezeOffer({
                held: 1,
                balance: 1000,
                today: "2026-12-14",
                purchases: [{ day: "2026-12-14", item: "freeze", price: 100 }],
            }),
        ).toMatchObject({ ok: false, reason: "today" });
        expect(freezeOffer({ held: 7, balance: 10_000, today: "2026-12-14", purchases: [] })).toMatchObject({
            ok: false,
            reason: "cap",
        });
    });

    test("buying records the day and the price paid", () => {
        const profile = defaultProfile();

        expect(buyFreeze(profile, { held: 1, balance: 500, today: "2026-12-14" })).toEqual({
            purchases: [{ day: "2026-12-14", item: "freeze", price: 200 }],
        });
        expect(buyFreeze(profile, { held: 1, balance: 100, today: "2026-12-14" })).toBeNull();
    });
});

describe("looks", () => {
    test("four looks with their prices", () => {
        expect(LOOKS.map((l) => [l.id, l.price])).toEqual([
            ["cap", 150],
            ["headphones", 300],
            ["glasses", 300],
            ["crown", 1000],
        ]);
    });

    test("a look is bought once and worn at once", () => {
        const profile = defaultProfile();
        const patch = buyLook(profile, "cap", { balance: 200, today: "2026-12-14" });

        expect(patch).toEqual({
            purchases: [{ day: "2026-12-14", item: "look:cap", price: 150 }],
            look: "cap",
        });
        expect(buyLook({ ...profile, ...patch }, "cap", { balance: 500, today: "2026-12-15" })).toBeNull();
        expect(buyLook(profile, "crown", { balance: 999, today: "2026-12-14" })).toBeNull();
    });
});

describe("profile fields", () => {
    test("purchases, claims and the look survive sanitizing; junk is dropped", () => {
        const clean = sanitizeProfile({
            purchases: [
                { day: "2026-12-14", item: "freeze", price: 100 },
                { day: "nope", item: "freeze", price: 1 },
                { day: "2026-12-14", item: "look:hat", price: 1 },
                { day: "2026-12-14", item: "look:crown", price: 1000 },
            ],
            claims: [
                { day: "2026-12-14", quest: 2, decimals: 100 },
                { day: "2026-12-14", quest: 1 },
                { day: "2026-12-14", quest: 7, decimals: 15 },
            ],
            look: "crown",
        });

        expect(clean.purchases).toEqual([
            { day: "2026-12-14", item: "freeze", price: 100 },
            { day: "2026-12-14", item: "look:crown", price: 1000 },
        ]);
        expect(clean.claims).toEqual([
            { day: "2026-12-14", quest: 2, decimals: 100 },
            { day: "2026-12-14", quest: 1, decimals: chestDecimals("2026-12-14", 1) },
        ]);
        expect(clean.look).toBe("crown");
        expect(sanitizeProfile({ look: "cape" }).look).toBeNull();
    });

    test("a look that wasn't bought isn't worn", () => {
        expect(sanitizeProfile({ look: "crown" }).look).toBeNull();
    });
});

describe("claimChest", () => {
    const day = "2026-12-11";

    it("records the claim once", () => {
        const patch = claimChest(defaultProfile(), day, 1);

        expect(patch).toEqual({ claims: [{ day, quest: 1, decimals: chestDecimals(day, 1) }] });
        expect(chestClaimed({ ...defaultProfile(), ...patch }, day, 1)).toBe(true);
        expect(claimChest({ ...defaultProfile(), ...patch }, day, 1)).toBeNull();
    });

    it("keeps days and slots apart", () => {
        const profile = { ...defaultProfile(), claims: [{ day, quest: 1, decimals: 15 }] };

        expect(chestClaimed(profile, day, 0)).toBe(false);
        expect(chestClaimed(profile, "2026-12-12", 1)).toBe(false);
    });
});

test("medals count each chunk once and only celebrate crossings", () => {
    MASTERY_TIERS.forEach(({ points }, i) => {
        expect(masteryTier(points - 1)).toBe(i - 1);
        expect(masteryTier(points)).toBe(i);
    });
    expect(masteryDecimals(new Map([[1, 250000]]))).toBe(6620);
    expect(masteryDecimals(new Map([[1, 30000]]))).toBe(870);
    const points = new Map([
        [1, 9999],
        [2, 299],
    ]);
    expect(masteryCounts(points)).toEqual([0, 0, 1, 0, 0, 0, 0, 0, 0]);
    expect(masteryGains(points, ranked(101)).map((g) => g.tier.name)).toEqual(["Emerald", "Bronze"]);
    expect(masteryGains(points, { ...ranked(101), mode: "challenge" })).toEqual([]);
    expect(masteryGains(points, { ...ranked(1), mode: "lesson", chunkTarget: 1 })).toHaveLength(1);
});
test("historical chests have fixed rolls, minimums and idempotent payouts", () => {
    const points = new Map([[1, 250000]]);
    const all = pendingMasteryChests(points, []);
    expect(all.map((c) => c.minimum)).toEqual([0, 1, 2, 2, 3, 3, 3, 4]);
    expect(all.at(-1)?.decimals).toBe(750);
    expect(new Set(all.map((c) => c.key)).size).toBe(8);
    for (const c of all) {
        expect(c.taps).toHaveLength(3);
        expect(c.taps.every((t) => t >= c.minimum)).toBe(true);
    }
    expect(pendingMasteryChests(points, [])).toEqual(all);
    const claims = all.map(({ key, decimals }) => ({ key, decimals }));
    expect(pendingMasteryChests(points, claims)).toEqual([]);
    const runs = Array.from({ length: 2500 }, () => ranked(100));
    const profile = defaultProfile();
    expect(
        decimalsBalance(runs, { ...profile, masteryClaims: [...claims, ...claims] }) -
            decimalsBalance(runs, profile),
    ).toBe(claims.reduce((sum, c) => sum + c.decimals, 0));
    expect(sanitizeProfile({ masteryClaims: [null, {}, ...claims] }).masteryClaims).toEqual(claims);
});
