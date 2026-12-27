import { describe, expect, test } from "vitest";

import {
    aimOf,
    completePrefs,
    FIRST_WORN,
    meetPrefs,
    NO_PREFS,
    packPrefs,
    prefsToSend,
    type SharedPrefs,
    setGoal,
    unpackPrefs,
} from "../src";

const chosen = (over: Partial<SharedPrefs["prefs"]>): SharedPrefs => ({
    ...NO_PREFS,
    prefs: { ...NO_PREFS.prefs, ...over },
});

describe("choices on several devices", () => {
    test("each one that changed on only one side is kept", () => {
        const met = meetPrefs(chosen({ goal: 500 }), {
            goal: null,
            flags: [],
            color: "rose",
            worn: FIRST_WORN,
        });

        expect(met).toEqual({
            prefs: { goal: 500, flags: [], color: "rose", worn: FIRST_WORN },
            known: { goal: null, flags: [], color: "rose", worn: FIRST_WORN },
        });
        expect(prefsToSend(met)).toEqual({ goal: 500, flags: [], color: "rose", worn: FIRST_WORN });
    });

    test("changed on both, the device that comes later wins", () => {
        expect(
            meetPrefs(chosen({ goal: 500 }), { goal: 200, flags: [], color: "lime", worn: FIRST_WORN }).prefs
                .goal,
        ).toBe(500);
    });

    test("each thing that is worn is a choice of its own", () => {
        const mine = chosen({ worn: { ...FIRST_WORN, head: "cap" } });
        const met = meetPrefs(mine, {
            ...NO_PREFS.prefs,
            worn: { ...FIRST_WORN, head: "crown", eyes: "shades" },
        });

        expect(met.prefs.worn).toEqual({ ...FIRST_WORN, head: "cap", eyes: "shades" });
        expect(prefsToSend(met)).toEqual(met.prefs);
    });

    test("a device that saved them before there was a choice has the first one", () => {
        const { worn, ...old } = NO_PREFS.prefs;
        const saved = { prefs: { ...old, goal: 300 }, known: old } as SharedPrefs;

        expect(completePrefs(saved)).toEqual({ prefs: { ...old, goal: 300, worn }, known: NO_PREFS.prefs });
    });

    test("flags of reached goals add up, and no device takes one away", () => {
        const met = meetPrefs(chosen({ flags: [100, 500] }), { ...NO_PREFS.prefs, flags: [100, 250] });

        expect(met.prefs.flags).toEqual([100, 250, 500]);
        expect(prefsToSend(met)?.flags).toEqual([100, 250, 500]);
        expect(prefsToSend(meetPrefs(NO_PREFS, { ...NO_PREFS.prefs, flags: [100] }))).toBeNull();
        expect(unpackPrefs('{"flags":[500,-1,"7",100,500]}').flags).toEqual([100, 500]);
    });

    test("nothing goes out when the account has it all", () => {
        expect(prefsToSend(NO_PREFS)).toBeNull();
        expect(
            prefsToSend(meetPrefs(NO_PREFS, { goal: 300, flags: [], color: "mint", worn: FIRST_WORN })),
        ).toBeNull();
    });

    test("they survive the way there and back, and what can't be read is left out", () => {
        const prefs = { goal: 1234, flags: [100, 500], color: "grape", worn: FIRST_WORN } as const;

        expect(unpackPrefs(packPrefs(prefs))).toEqual(prefs);
        expect(unpackPrefs('{"goal":1234,"color":"plaid"}')).toEqual({
            goal: 1234,
            flags: [],
            color: "lime",
            worn: FIRST_WORN,
        });

        expect(
            unpackPrefs('{"worn":{"head":"glasses","eyes":"telescope","neck":"bow","band":"cap"}}').worn,
        ).toEqual({ ...FIRST_WORN, neck: "bow" });
        expect(unpackPrefs('{"worn":{"band":null,"keys":null}}').worn).toEqual({ ...FIRST_WORN, band: null });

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
    expect(aimOf({ goal: 200, flags: [], color: "lime", worn: FIRST_WORN }, 50)).toEqual({
        at: 200,
        left: 150,
        share: 0.25,
    });
    expect(aimOf({ goal: 200, flags: [], color: "lime", worn: FIRST_WORN }, 900)).toEqual({
        at: 200,
        left: 0,
        share: 1,
    });
});

test("a goal that was reached keeps its flag, one that was given up doesn't", () => {
    const { prefs } = chosen({ goal: 200, flags: [100] });

    expect(setGoal(prefs, 500, 220)).toEqual({ goal: 500, flags: [100, 200] });
    expect(setGoal(prefs, 500, 199)).toEqual({ goal: 500, flags: [100] });
    // The first goal nobody has to pick.
    expect(setGoal(NO_PREFS.prefs, 500, 130)).toEqual({ goal: 500, flags: [100] });
});
