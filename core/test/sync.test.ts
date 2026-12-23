import { describe, expect, test } from "vitest";

import {
    meetPlans,
    NO_PLANS,
    type Plan,
    packPlans,
    packRun,
    plansToSend,
    type Run,
    type SharedPlans,
    settlePlans,
    unpackPlans,
    unpackRun,
} from "../src";

const RUN: Run = {
    id: "a",
    mode: "ranked",
    day: "2026-12-23",
    at: 1_798_000_000_000,
    from: 1,
    to: 212,
    ms: 81_250,
    slips: [213],
    splits: [38_100, 77_400],
    goal: 10,
    earned: [[1, 212]],
    clean: [[1, 212]],
    aided: [],
    bonus: [[1, 100]],
    learned: [1, 2],
    checkpoints: [],
    xp: 21_200,
    coins: 212,
};

const TENS: Plan = [Array.from({ length: 10 }, () => 10)];
const HALVES: Plan = [[50, 50]];
const FIFTHS: Plan = [[20, 20, 20, 20, 20]];

describe("a packed run", () => {
    test("comes back as it was", () => {
        expect(unpackRun("a", packRun(RUN))).toEqual(RUN);
        expect(unpackRun("a", packRun({ ...RUN, ms: null, goal: null }))).toEqual({
            ...RUN,
            ms: null,
            goal: null,
        });
    });

    test("keeps what was doubled, with and without Runway", () => {
        for (const run of [
            { ...RUN, boosted: { xp: 81_250 } },
            { ...RUN, boosted: { coin: 0 }, input: "runway" as const },
            { ...RUN, boosted: { xp: 1, coin: 2 } },
        ]) {
            expect(unpackRun("a", packRun(run))).toEqual(run);
        }
    });

    test("is left alone when it can't be read", () => {
        const later = packRun(RUN).replace("[1,", "[2,");

        for (const packed of [later, "", "{}", "[1]", 7, null, packRun(RUN).replace("ranked", "chess")]) {
            expect(unpackRun("a", packed)).toBeNull();
        }

        expect(unpackRun("a", packRun(RUN).replace("[[1,212]]", '[["1",212]]'))).toBeNull();
    });
});

test("packed groups come back without those that don't add up", () => {
    expect(unpackPlans(packPlans({ 2: TENS, 5: HALVES }))).toEqual({ 2: TENS, 5: HALVES });
    expect(unpackPlans('{"2":[[50,50]],"3":[[50,40]],"4":[[100,-5,5]],"x":[[100]]}')).toEqual({ 2: HALVES });
    expect(unpackPlans("nonsense")).toEqual({});
});

describe("groups changed on two devices", () => {
    const device = (over: Partial<SharedPlans>): SharedPlans => ({ ...NO_PLANS, ...over });

    test("changes to different chunks are both kept", () => {
        const met = meetPlans(device({ plans: { 1: TENS } }), { 4: HALVES });

        expect(met).toEqual({ plans: { 1: TENS, 4: HALVES }, known: { 4: HALVES }, clashes: {} });
        expect(plansToSend(met)).toEqual({ 1: TENS, 4: HALVES });
    });

    test("a newer change from the account replaces what this device only had from it", () => {
        const met = meetPlans(device({ plans: { 1: TENS }, known: { 1: TENS } }), { 1: HALVES });

        expect(met.plans).toEqual({ 1: HALVES });
        expect(plansToSend(met)).toBeNull();
    });

    test("the same chunk changed on both stays as it is here until the player picks", () => {
        const met = meetPlans(device({ plans: { 1: TENS, 2: TENS } }), { 1: HALVES });

        expect(met.plans[1]).toEqual(TENS);
        expect(met.clashes).toEqual({ 1: HALVES });
        expect(plansToSend(met)).toEqual({ 1: HALVES, 2: TENS });

        const again = meetPlans(met, { 1: HALVES, 2: TENS });
        expect(again.clashes).toEqual({ 1: HALVES });
        expect(plansToSend(again)).toBeNull();

        const settled = settlePlans(again, 1, again.plans);
        expect(settled.clashes).toEqual({});
        expect(plansToSend(settled)).toEqual({ 1: TENS, 2: TENS });
    });

    test("an open clash follows the account, and goes when both have the same", () => {
        const open = meetPlans(device({ plans: { 1: TENS } }), { 1: HALVES });

        expect(meetPlans(open, { 1: FIFTHS }).clashes).toEqual({ 1: FIFTHS });
        expect(meetPlans(open, { 1: TENS }).clashes).toEqual({});
    });

    test("the same change on both is no clash", () => {
        expect(meetPlans(device({ plans: { 1: TENS } }), { 1: TENS }).clashes).toEqual({});
    });
});
