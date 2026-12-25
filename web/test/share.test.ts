import type { ItemId } from "@spidrun/core";
import { describe, expect, test } from "vitest";

import {
    type Choices,
    cardOf,
    FIRST_CHOICES,
    looksFor,
    messageOf,
    readChoices,
    type Shareable,
} from "../src/screens/share/card";
import { saysOf } from "../src/screens/share/paint";

const TODAY = "2026-12-25";
const RUN: Shareable = { kind: "run", digits: 412, mode: "ranked", isBest: true };
const NONE: ReadonlySet<ItemId> = new Set();
const SOME: ReadonlySet<ItemId> = new Set(["ink-mint", "share-paper", "cap"]);
const own = (
    change: { words?: string; name?: string; today?: string; owned?: ReadonlySet<ItemId> } = {},
) => ({
    words: "",
    name: "Maya",
    today: TODAY,
    owned: NONE,
    ...change,
});
const picked = (change: Partial<Choices>): Choices => ({ ...FIRST_CHOICES, ...change });

describe("a look for the picture", () => {
    const names = (owned: ReadonlySet<ItemId>, today = TODAY) =>
        looksFor(RUN, today, owned).map(({ name }) => name);

    test("is one of the free colors, or something the player has", () => {
        expect(names(NONE)).toEqual(["As it comes", "Blue", "Purple"]);
        expect(names(SOME)).toEqual(["As it comes", "Blue", "Purple", "Mint picture", "Paper picture"]);
    });

    test("from the shop is on the card once it is picked, and only then", () => {
        const mine = own({ owned: SOME });
        const paper = cardOf(RUN, picked({ look: "share-paper" }), mine);

        expect(paper.behind?.ink).toBe(paper.bigInk);
        expect(cardOf(RUN, FIRST_CHOICES, mine).behind).toBeNull();
        expect(cardOf(RUN, picked({ look: "ink-mint" }), mine)).toMatchObject({
            ink: "#2fd6b0",
            behind: null,
        });
    });

    test("that isn't the player's is as if none was picked", () => {
        for (const look of ["share-paper", "ink-mint", "cap", "nothing"]) {
            expect(cardOf(RUN, picked({ look }), own())).toEqual(cardOf(RUN, FIRST_CHOICES, own()));
        }
    });

    test("on Pi Day is only a color", () => {
        const day = "2027-03-14";

        expect(names(SOME, day)).not.toContain("Paper picture");
        expect(
            cardOf(RUN, picked({ look: "share-paper" }), own({ owned: SOME, today: day })).behind,
        ).toBeNull();
    });
});

describe("a run", () => {
    test("asks a friend to beat it, and leaves the name out until it is chosen", () => {
        const card = cardOf(RUN, FIRST_CHOICES, own());

        expect(card).toMatchObject({
            big: "412",
            line: "digits of pi from memory",
            facts: "New best",
            name: "",
        });
        expect(saysOf(card, "address")).toBe("Beat me at spidrun.com");
        expect(messageOf(RUN, FIRST_CHOICES, own())).toEqual({
            text: "I typed 412 digits of pi from memory. Can you beat it?",
            url: "https://spidrun.com/beat/412",
        });
    });

    test("carries the name in the picture and the link", () => {
        expect(cardOf(RUN, picked({ hasName: true }), own()).name).toBe("@Maya");
        expect(messageOf(RUN, picked({ hasName: true }), own()).url).toBe(
            "https://spidrun.com/beat/412?by=Maya",
        );
        expect(cardOf(RUN, picked({ hasName: true }), own({ name: " " })).name).toBe("");
    });

    test("without its link the address is in neither", () => {
        const choices = picked({ hasLink: false, hasName: true });

        expect(saysOf(cardOf(RUN, choices, own()), "address")).toBe("");
        expect(messageOf(RUN, choices, own())).toEqual({
            text: "I typed 412 digits of pi from memory.",
            url: null,
        });
    });

    test("in No Mercy says so and links to it", () => {
        const hard: Shareable = { ...RUN, mode: "mercy", isBest: false };

        expect(cardOf(hard, FIRST_CHOICES, own()).facts).toBe("No Mercy");
        expect(messageOf(hard, FIRST_CHOICES, own()).url).toBe("https://spidrun.com/beat/412/no-mercy");
    });
});

test("own words take the line's place, and the line moves to the details", () => {
    const card = cardOf(RUN, FIRST_CHOICES, own({ words: "On the bus!" }));

    expect(card).toMatchObject({
        big: "412",
        line: "On the bus!",
        facts: "digits of pi from memory  ·  New best",
    });
    expect(cardOf(RUN, picked({ hasDetails: false }), own({ words: "On the bus!" })).facts).toBe("");
});

test("one of anything is said as one", () => {
    expect(cardOf({ ...RUN, digits: 1 }, FIRST_CHOICES, own()).line).toBe("digit of pi from memory");
    expect(messageOf({ kind: "streak", days: 1 }, FIRST_CHOICES, own()).text).toBe(
        "1 day of typing pi from memory.",
    );
    expect(cardOf({ kind: "medal", medal: "gold", chunks: 1 }, FIRST_CHOICES, own()).line).toBe(
        "medal for a chunk of pi",
    );
});

test("a profile shows the best run, or what was learned before there is one", () => {
    const me = { kind: "me", learned: 300, level: 7, streak: 4 } as const;

    expect(cardOf({ ...me, best: 250 }, FIRST_CHOICES, own())).toMatchObject({
        big: "250",
        lit: 250,
        facts: "300 learned  ·  Level 7  ·  4-day streak",
    });
    expect(cardOf({ ...me, best: 0 }, FIRST_CHOICES, own())).toMatchObject({
        big: "300",
        line: "digits of pi learned",
        facts: "Level 7  ·  4-day streak",
    });
});

describe("colors", () => {
    test("one that looks like the card's own isn't offered twice, and then doesn't change it", () => {
        expect(cardOf(RUN, picked({ look: "green" }), own())).toEqual(cardOf(RUN, FIRST_CHOICES, own()));
        expect(cardOf(RUN, picked({ look: "blue" }), own()).ink).toBe("#1cb0f6");
    });

    test("Pi Day dresses every card and says so, whatever the color", () => {
        const party = cardOf(RUN, picked({ look: "blue" }), own({ today: "2027-03-14" }));

        expect(party).toMatchObject({ isParty: true, ink: "#1cb0f6", facts: "Pi Day 2027  ·  New best" });
        expect(cardOf(RUN, FIRST_CHOICES, own()).isParty).toBe(false);
    });
});

test("choices that can't be read are the first ones", () => {
    expect(readChoices("no")).toBeNull();
    expect(readChoices({ isTall: true, look: 7, hasLink: 3 })).toEqual({ ...FIRST_CHOICES, isTall: true });
});
