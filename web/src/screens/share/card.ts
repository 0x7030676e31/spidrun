import {
    type Challenge,
    cleanName,
    type DayKey,
    gemFor,
    type ItemId,
    type MedalId,
    type Raise,
} from "@spidrun/core";

import { dateOf, monthName, yearOf } from "../../lib/calendar";
import { blend, hexOf, type Rgb, rgbOf } from "../../lib/color";
import { count } from "../../lib/format";
import { heatOf } from "../../lib/heat";
import { linkTo, SITE } from "../../lib/links";
import { MEDAL_NAMES, metalOf } from "../../lib/medalLook";
import { isPiDay } from "../../lib/piDay";
import { gemColor } from "../../ui/gemArt";
import type { RhoMood } from "../../ui/rhoArt";
import { type ShareLook, shareLook } from "../../ui/shop/shareLooks";

/** What a share button is about. */
export type Shareable =
    | { kind: "run"; digits: number; mode: Challenge["mode"]; isBest: boolean }
    | { kind: "streak"; days: number }
    | { kind: "medal"; medal: MedalId; chunks: number }
    | { kind: "raises"; raises: readonly Raise[] }
    | { kind: "level"; level: number }
    | { kind: "me"; best: number; learned: number; level: number; streak: number }
    | { kind: "totals"; digits: number; time: string; since: string };

/** What the player chose for their pictures. It stays for the next one; their own words don't, since they were about this one. */
export interface Choices {
    isTall: boolean;
    /** Null for the one that goes with what is shared. */
    ink: string | null;
    hasName: boolean;
    hasDetails: boolean;
    hasLink: boolean;
}

export const FIRST_CHOICES: Choices = {
    isTall: false,
    ink: null,
    hasName: false,
    hasDetails: true,
    hasLink: true,
};

export const INKS = [
    { ink: "#58cc02", name: "Green" },
    { ink: "#1cb0f6", name: "Blue" },
    { ink: "#a560ff", name: "Purple" },
    { ink: "#ff7ab0", name: "Pink" },
    { ink: "#ffb020", name: "Gold" },
] as const;

export const LONGEST_WORDS = 48;

export type Art =
    | { kind: "rho"; mood: RhoMood }
    | { kind: "flame"; days: number }
    | { kind: "medals"; medals: readonly MedalId[] }
    | { kind: "gem"; level: number };

/** A picture to share, before it is drawn. */
export interface Card {
    ink: string;
    ground: string;
    /** From the shop, in place of the plain ground. */
    behind: ShareLook | null;
    art: Art;
    /** The first digits of pi that are lit, when it is about how many there are. */
    lit: number | null;
    big: string;
    /** The big line is a number in the digits' own font. */
    isNumber: boolean;
    bigInk: string;
    /** Under the big line. */
    line: string;
    /** Smaller, under that. Empty for none. */
    facts: string;
    /** With the @, or empty for none. */
    name: string;
    /** In front of the address. */
    lead: string;
    hasLink: boolean;
    isParty: boolean;
}

/** What each kind says, before the player's choices. */
interface Look extends Pick<Card, "ink" | "ground" | "art" | "big" | "line"> {
    lit?: number;
    isWord?: boolean;
    bigInk?: string;
    facts?: string;
    /** Sent along with the picture. */
    text: string;
}

const GO = "#58cc02";
const NIGHT = "#0d1613";
const PARTY = { ink: "#ff7ab0", ground: "#241030" } as const;
const digits = (n: number): string => (n === 1 ? "digit" : "digits");
const dateWords = (day: DayKey): string => `${dateOf(day)} ${monthName(day)} ${yearOf(day)}`;
const listed = (facts: readonly (string | false)[]): string => facts.filter(Boolean).join("  ·  ");

function lookOf(what: Shareable, today: DayKey): Look {
    switch (what.kind) {
        case "run": {
            const isHard = what.mode === "mercy";

            return {
                ink: isHard ? "#ff3d1f" : GO,
                ground: isHard ? "#1d0b08" : NIGHT,
                art: { kind: "rho", mood: "cheer" },
                lit: what.digits,
                big: count(what.digits),
                line: `${digits(what.digits)} of pi from memory`,
                facts: listed([isHard && "No Mercy", what.isBest && "New best"]),
                text: `I typed ${count(what.digits)} ${digits(what.digits)} of pi from memory${isHard ? " in No Mercy" : ""}.`,
            };
        }
        case "streak":
            return {
                ink: heatOf(what.days).ink,
                ground: "#1a0f0a",
                art: { kind: "flame", days: what.days },
                big: count(what.days),
                bigInk: heatOf(what.days).ink,
                line: "day streak",
                facts: "Typing pi from memory",
                text: `${count(what.days)} ${what.days === 1 ? "day" : "days in a row"} of typing pi from memory.`,
            };
        case "medal":
            return {
                ink: metalOf(what.medal)[0],
                ground: "#12161c",
                art: { kind: "medals", medals: [what.medal] },
                big: MEDAL_NAMES[what.medal],
                isWord: true,
                line:
                    what.chunks === 1
                        ? "medal for a chunk of pi"
                        : `medals for ${count(what.chunks)} chunks of pi`,
                facts: dateWords(today),
                text:
                    what.chunks === 1
                        ? `A ${MEDAL_NAMES[what.medal]} medal for a chunk of pi.`
                        : `${count(what.chunks)} ${MEDAL_NAMES[what.medal]} medals for chunks of pi.`,
            };
        case "raises": {
            const { raises } = what;
            const best = raises.at(-1);
            const medals = raises.slice(-3).map(({ to }) => to);
            const only = raises.length === 1 ? best : undefined;

            return {
                ink: metalOf(best?.to ?? "bronze")[0],
                ground: "#12161c",
                art: { kind: "medals", medals },
                big: only ? MEDAL_NAMES[only.to] : `${count(raises.length)} medals`,
                isWord: true,
                line: only ? `for chunk ${count(only.chunk)} of pi` : "in one run of pi",
                facts: dateWords(today),
                text: only
                    ? `A ${MEDAL_NAMES[only.to]} medal for chunk ${count(only.chunk)} of pi.`
                    : `${count(raises.length)} better medals in one run of pi.`,
            };
        }
        case "level":
            return {
                ink: gemColor(gemFor(what.level)),
                ground: "#12131c",
                art: { kind: "gem", level: what.level },
                big: `Level ${count(what.level)}`,
                isWord: true,
                line: "learning pi by heart",
                facts: dateWords(today),
                text: `Level ${count(what.level)} at learning pi by heart.`,
            };
        case "me": {
            // The best run is what someone is proud of. Before there is one, it's what they have learned.
            const many = what.best || what.learned;

            return {
                ink: GO,
                ground: NIGHT,
                art: { kind: "rho", mood: "happy" },
                lit: many,
                big: count(many),
                line: `${digits(many)} of pi ${what.best ? "from memory" : "learned"}`,
                facts: listed([
                    what.best > 0 && what.learned > 0 && `${count(what.learned)} learned`,
                    `Level ${count(what.level)}`,
                    what.streak > 0 && `${count(what.streak)}-day streak`,
                ]),
                text: what.best
                    ? `My best run is ${count(many)} ${digits(many)} of pi from memory.`
                    : `I've learned ${count(many)} ${digits(many)} of pi.`,
            };
        }
        case "totals":
            return {
                ink: "#1cb0f6",
                ground: "#0a151d",
                art: { kind: "rho", mood: "proud" },
                big: count(what.digits),
                line: `${digits(what.digits)} of pi typed from memory`,
                facts: `${what.time ? `${what.time} since` : "Since"} ${what.since}`,
                text: `${count(what.digits)} ${digits(what.digits)} of pi typed from memory since ${what.since}.`,
            };
    }
}

/** Nobody would tell them apart as two dots, so the card's own stands for both. */
function isAlike(a: string, b: string): boolean {
    const [one, other] = [rgbOf(a), rgbOf(b)];

    return Math.hypot(one[0] - other[0], one[1] - other[1], one[2] - other[2]) < 60;
}

/** A link that asks a friend to beat a run goes with the picture of one. */
export const isDare = (what: Shareable, { hasLink }: Pick<Choices, "hasLink">): boolean =>
    what.kind === "run" && hasLink;

const ownInk = (what: Shareable, today: DayKey): string =>
    isPiDay(today) ? PARTY.ink : lookOf(what, today).ink;

/** Pi Day has a look of its own. */
const behindOn = (today: DayKey, share: ItemId | null): ShareLook | null =>
    isPiDay(today) ? null : shareLook(share);

/** The colors to pick from. The card's own is first, as null, and only that one has the background from the shop. */
export function inksFor(
    what: Shareable,
    today: DayKey,
    share: ItemId | null = null,
): readonly { ink: string | null; name: string; shows: string }[] {
    const own = behindOn(today, share)?.ground ?? ownInk(what, today);

    return [
        { ink: null, name: "As it comes", shows: own },
        ...INKS.filter(({ ink }) => !isAlike(ink, own)).map(({ ink, name }) => ({ ink, name, shows: ink })),
    ];
}

const DEEP: Rgb = [10, 15, 20];

/** Everything on the picture. `words` take the place of the line under the number, which then moves to the details. */
export function cardOf(
    what: Shareable,
    choices: Choices,
    own: { words: string; name: string; today: DayKey; share?: ItemId | null },
): Card {
    const look = lookOf(what, own.today);
    const isParty = isPiDay(own.today);
    const ink =
        inksFor(what, own.today, own.share).find((one) => one.ink !== null && one.ink === choices.ink)?.ink ??
        null;
    const behind = ink ? null : behindOn(own.today, own.share ?? null);
    const name = cleanName(own.name);
    const facts = [isParty && `Pi Day ${yearOf(own.today)}`, own.words !== "" && look.line, look.facts ?? ""];

    return {
        ink: ink ?? ownInk(what, own.today),
        ground: ink ? hexOf(blend(DEEP, rgbOf(ink), 0.09)) : isParty ? PARTY.ground : look.ground,
        behind,
        art: look.art,
        lit: look.lit ?? null,
        big: look.big,
        isNumber: !look.isWord,
        bigInk: ink || isParty ? "#ffffff" : (behind?.ink ?? look.bigInk ?? "#ffffff"),
        line: own.words || look.line,
        facts: choices.hasDetails ? listed(facts) : "",
        name: choices.hasName && name ? `@${name}` : "",
        lead: isDare(what, choices) ? "Beat me at " : "",
        hasLink: choices.hasLink,
        isParty,
    };
}

/** What is sent next to the picture. Without the link the address is nowhere in it. */
export function messageOf(
    what: Shareable,
    choices: Choices,
    own: { name: string; today: DayKey },
): { text: string; url: string | null } {
    const { text } = lookOf(what, own.today);

    if (what.kind === "run" && choices.hasLink) {
        const by = choices.hasName ? own.name : "";

        return {
            text: `${text} Can you beat it?`,
            url: linkTo({ digits: what.digits, mode: what.mode, by }),
        };
    }

    return { text, url: choices.hasLink ? SITE : null };
}

/** The player's own line, as it can stand on a picture. */
export const tidyWords = (words: string): string => words.replace(/\s+/g, " ").trim();

const isInk = (value: unknown): value is string => INKS.some(({ ink }) => ink === value);

export function readChoices(kept: unknown): Choices | null {
    if (typeof kept !== "object" || kept === null) {
        return null;
    }

    const found: Partial<Record<keyof Choices, unknown>> = kept;
    const flag = (key: "isTall" | "hasName" | "hasDetails" | "hasLink"): boolean => {
        const value = found[key];

        return typeof value === "boolean" ? value : FIRST_CHOICES[key];
    };

    return {
        isTall: flag("isTall"),
        ink: isInk(found.ink) ? found.ink : null,
        hasName: flag("hasName"),
        hasDetails: flag("hasDetails"),
        hasLink: flag("hasLink"),
    };
}
