import { describe, expect, test } from "vitest";

import { aimOf, meetPrefs, NO_PREFS, packPrefs, prefsToSend, type SharedPrefs, unpackPrefs } from "../src";

const chosen = (over: Partial<SharedPrefs["prefs"]>): SharedPrefs => ({
    ...NO_PREFS,
    prefs: { ...NO_PREFS.prefs, ...over },
});

describe("choices on several devices", () => {
    test("each one that changed on only one side is kept", () => {
        const met = meetPrefs(chosen({ goal: 500 }), { goal: null, color: "rose" });

        expect(met).toEqual({
            prefs: { goal: 500, color: "rose" },
            known: { goal: null, color: "rose" },
        });
        expect(prefsToSend(met)).toEqual({ goal: 500, color: "rose" });
    });

    test("changed on both, the device that comes later wins", () => {
        expect(meetPrefs(chosen({ goal: 500 }), { goal: 200, color: "lime" }).prefs.goal).toBe(500);
    });

    test("nothing goes out when the account has it all", () => {
        expect(prefsToSend(NO_PREFS)).toBeNull();
        expect(prefsToSend(meetPrefs(NO_PREFS, { goal: 300, color: "mint" }))).toBeNull();
    });

    test("they survive the way there and back, and what can't be read is left out", () => {
        const prefs = { goal: 1234, color: "grape" } as const;

        expect(unpackPrefs(packPrefs(prefs))).toEqual(prefs);
        expect(unpackPrefs('{"goal":1234,"color":"plaid"}')).toEqual({ goal: 1234, color: "lime" });

        for (const broken of [
            "",
            "null",
            "7",
            '{"goal":-3}',
            '{"goal":"12"}',
            '{"goal":1.5}',
            '{"goal":100001}',
        ]) {
            expect(unpackPrefs(broken)).toEqual(NO_PREFS.prefs);
        }
    });
});

test("the player's own goal, and 100 until there is one", () => {
    expect(aimOf(NO_PREFS.prefs, 0)).toEqual({ at: 100, left: 100, share: 0 });
    expect(aimOf({ goal: 200, color: "lime" }, 50)).toEqual({ at: 200, left: 150, share: 0.25 });
    expect(aimOf({ goal: 200, color: "lime" }, 900)).toEqual({ at: 200, left: 0, share: 1 });
});
