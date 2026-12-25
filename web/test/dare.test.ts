import type { Plans, Session } from "@spidrun/core";
import { afterEach, describe, expect, test, vi } from "vitest";

import type { Outcome } from "../src/account/account";
import { type Dare, dareFor, rememberDare, rememberName } from "../src/lib/dare";
import { linkTo, openedChallenge, openLink, putChallengeAway } from "../src/lib/links";
import { endingOf } from "../src/screens/result/endings";

const PLANS: Plans = {};
/** A challenge never asks for a digit. */
const MAYA: Dare = { digits: 412, mode: "ranked", by: "Maya", run: "one" };
const session = (reached: number, more: Partial<Session> = {}) =>
    ({ id: "one", mode: "ranked", reached, from: 1, reserve: null, ...more }) as Session;

function after(reached: number, dare: Dare | null, best = 1000, mode: "ranked" | "mercy" = "ranked") {
    const overview = (most: number) => ({ best: { ranked: most, mercy: most } });
    const outcome = {
        session: session(reached, { mode }),
        before: overview(best),
        after: overview(Math.max(best, reached)),
    } as unknown as Outcome;
    const ending = endingOf(outcome, PLANS, dare);

    if (ending.kind !== "tally") {
        throw new Error(`got ${ending.kind}`);
    }

    return ending;
}

afterEach(() => localStorage.clear());

describe("what a run against a friend comes to", () => {
    test("more digits beat it, and can be sent back", () => {
        const ending = after(450, MAYA);

        expect(ending).toMatchObject({ title: "You won!", text: "38 more than @Maya." });
        expect(ending.isGreat).toBe(true);
        expect(ending.actions.map(({ label }) => label)).toEqual(["Send it back", "Play again", "Done"]);
        expect(ending.actions[0]?.shares).toEqual({
            kind: "run",
            digits: 450,
            mode: "ranked",
            isBest: false,
        });
    });

    test("as many or fewer don't, and it can be tried again", () => {
        expect(after(412, MAYA)).toMatchObject({ title: "A tie!", text: "Exactly @Maya's 412." });
        expect(after(400, MAYA)).toMatchObject({ title: "So close!", text: "12 short of @Maya's 412." });
        expect(after(50, MAYA).title).toBe("digits");
        expect(after(50, MAYA, 20).title).toBe("New best!");
        expect(after(400, MAYA).actions.map(({ label }) => label)).toEqual(["Try again", "Done"]);
    });

    test("a friend without a name", () => {
        expect(after(450, { ...MAYA, by: "" }).text).toBe("38 more than 412.");
    });

    test("any other run says what it always did", () => {
        expect(after(450, null)).toMatchObject({ title: "digits", text: "Your best is 1,000." });
        expect(after(450, null).shares).toEqual({ kind: "run", digits: 450, mode: "ranked", isBest: false });
        expect(after(450, null).next).toBe(451);
    });
});

test("a challenge is about the run it was taken on with, or one that beats it in its mode", () => {
    expect(dareFor(MAYA, session(10))).toBe(MAYA);
    expect(dareFor(MAYA, session(10, { id: "two" }))).toBeNull();
    expect(dareFor(MAYA, session(413, { id: "two" }))).toBe(MAYA);
    expect(dareFor(MAYA, session(413, { id: "two", mode: "mercy" }))).toBeNull();
    expect(dareFor(null, session(413))).toBeNull();
});

describe("links", () => {
    test("one with a challenge is told once, any other isn't", () => {
        openLink("https://spidrun.com/beat/nothing");
        expect(openedChallenge()).toBeNull();

        openLink("https://spidrun.com/beat/412?by=Maya");
        expect(openedChallenge()).toEqual({ digits: 412, mode: "ranked", by: "Maya" });

        putChallengeAway();
        expect(openedChallenge()).toBeNull();
    });

    test("the one that is sent opens the same challenge", () => {
        expect(linkTo({ digits: 120, mode: "mercy", by: "Zoë" })).toBe(
            "https://spidrun.com/beat/120/no-mercy?by=Zo%C3%AB",
        );
    });
});

describe("what is remembered", () => {
    test("a challenge waits across visits", () => {
        rememberDare()[1](MAYA);
        expect(rememberDare()[0]()).toEqual(MAYA);

        rememberDare()[1](null);
        expect(rememberDare()[0]()).toBeNull();
    });

    test("nothing broken comes back", () => {
        vi.spyOn(console, "warn").mockImplementation(() => {});

        for (const kept of ['{"digits":0}', '{"digits":412,"mode":"learn"}', "7", "[]", "{"]) {
            localStorage.setItem("spidrun:dare", kept);
            expect(rememberDare()[0](), kept).toBeNull();
        }

        localStorage.setItem("spidrun:name", '"  @<b>Maya  "');
        expect(rememberName()[0]()).toBe("bMaya");
    });
});
