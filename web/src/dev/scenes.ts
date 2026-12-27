import {
    type Activity,
    addDays,
    chestItem,
    type DayKey,
    type Entry,
    freezeItem,
    type Input,
    ITEMS,
    type ItemId,
    isWornSlot,
    type Tier,
    type Worn,
    wearItem,
    xpToReach,
} from "@spidrun/core";

import { INTROS, type IntroId } from "../lib/intros";
import type { Update } from "../lib/updates";
import type { Place, Tab } from "../screens/home/Home";
import { INTRO_NAMES } from "../screens/intro/slides";
import type { SignInProblem } from "../sync/identity";
import type { Typing } from "./autopilot";
import type { PlayerId } from "./players";
import type { PretendCloud } from "./pretendCloud";

/** Signing in and the account, made up. */
export interface PretendAccount {
    /** Left out for a guest. */
    signedIn?: boolean;
    /** Sessions the account doesn't have. */
    unsent?: number;
    mood?: PretendCloud["mood"];
    /** What goes wrong when signing in. */
    problem?: SignInProblem;
    /** A chunk whose groups another device changed too. */
    clash?: number;
    /** Deleted on another device. */
    deleted?: boolean;
}

/** A place in the app: whose progress it has, and what is started and typed to get there. */
export interface Scene {
    name: string;
    player: PlayerId;
    tab?: Tab;
    place?: Place | "invite" | "nudge";
    account?: PretendAccount;
    /** The player's own goal, in digits. */
    goal?: number;
    /** Goals reached before it. */
    flags?: readonly number[];
    /** What was picked to wear, if it is the player's. */
    worn?: Partial<Worn>;
    /** The look their last shared picture had. */
    picture?: ItemId;
    /** What was claimed and bought, and the quests that were given. */
    ledger?: (today: DayKey) => Entry[];
    /** Chests to open right away. */
    chests?: "first" | "all";
    /** A kind of run to explain. */
    intro?: IntroId;
    /** Shows the end of the last streak. */
    lost?: boolean;
    /** A newer version of the app. */
    update?: Update;
    /** Taps the only chest had before. */
    tapped?: number;
    activity?: Activity;
    typing?: Typing;
    /** As picked in the settings when left out. */
    input?: Input;
    /** One page of a result on its own, with made-up numbers. */
    page?:
        | { kind: "goal"; at: number; from: number; to: number; run?: number }
        | { kind: "level"; xp: readonly [before: number, after: number] }
        | { kind: "earned"; items: readonly ItemId[] }
        | { kind: "checkpoint"; index: number }
        | { kind: "streak"; days: number; frozen?: number[] };
    /** A link that opens the app. */
    link?: string;
    /** On 14 March. */
    piDay?: boolean;
    /** All drawings instead of the app. */
    drawings?: boolean;
}

const PASS: Activity = { mode: "pass", chunk: 18 };
const free = (after: number, aim: number): Activity => ({ mode: "free", after, aim });
const REVIEW: Activity = { mode: "review", chunk: 7 };
const sequence = (count: number): Activity => ({ mode: "sequence", after: 0, to: 1700, count, weak: true });
/** Just short of `level`, and `more` XP later. */
const towards = (level: number, more: number): Scene["page"] => ({
    kind: "level",
    xp: [xpToReach(level) - 120, xpToReach(level) - 120 + more],
});
const quests = (day: DayKey, ...items: string[]): Entry => ({
    id: `quests:${day}`,
    kind: "claim",
    coins: 0,
    items,
});
const chests =
    (...tiers: Tier[]) =>
    (): Entry[] => [{ id: "dev", kind: "claim", coins: 0, items: tiers.map(chestItem) }];
const OPENED: Entry = {
    id: "open:before",
    kind: "claim",
    coins: 100,
    items: ["ups:000", "xp15", "xp15", "xp30", "coin15"],
};
/** Fifteen minutes of double XP that are on already. */
const ON: Entry[] = [
    { id: "open:on", kind: "claim", coins: 0, items: ["xp15"] },
    { id: "use:open:on", kind: "claim", coins: 0, items: ["use:xp15"] },
];
const CLOTHES: Entry[] = [
    {
        id: "dev:clothes",
        kind: "claim",
        coins: 900,
        items: ["cap", "glasses", "bow", "keys-ocean", "keys-berry", "keys-gold"].map(wearItem),
    },
];
const EVERYTHING: Entry[] = [
    { id: "dev:everything", kind: "claim", coins: 5000, items: ITEMS.map(({ id }) => wearItem(id)) },
];
const RICH: Entry[] = [{ id: "dev:rich", kind: "claim", coins: 1500, items: [] }];
const held =
    (many: number) =>
    (today: DayKey): Entry[] => [
        { id: "dev:held", kind: "claim", coins: 0, items: Array(many).fill(freezeItem(today)) },
    ];
const LAST: Activity = { mode: "learn", chunk: 18, section: 3 };

export const SCENES: Record<string, readonly Scene[]> = {
    Home: [
        { name: "First visit", player: "new" },
        { name: "Today, first week", player: "week" },
        { name: "Today, a month in", player: "month" },
        {
            name: "Today, all done",
            player: "finished",
            ledger: (today) => [quests(today, "digits:400", "run:300", "row:9000")],
        },
        { name: "Pi Day", player: "month", piDay: true },
        { name: "Pi Day, three slices", player: "snack", piDay: true },
        { name: "Pi Day, the whole pie", player: "played", piDay: true },
        {
            name: "Update required",
            player: "month",
            update: { version: "9.0.0", isRequired: true },
        },
        { name: "Update offered", player: "month", update: { version: "9.0.0", isRequired: false } },
        { name: "Path", player: "month", tab: "learn" },
        { name: "Path, ready for the pass", player: "ready", tab: "learn" },
        { name: "Path, checkpoint next", player: "checkpoint", tab: "learn" },
        { name: "Path, at its end", player: "all", tab: "learn" },
        { name: "Ranked", player: "month", tab: "ranked" },
    ],
    Quests: [
        {
            name: "Quests, two done",
            player: "played",
            ledger: (today) => [quests(today, "digits:400", "run:300", "row:600")],
        },
        {
            name: "Quests, one left from before",
            player: "played",
            ledger: (today) => [
                quests(addDays(today, -1), "digits:9000", "run:500", "chunks:90"),
                quests(today, "learn:25", "run:300", "speed:40"),
            ],
        },
        {
            name: "Quests, several from before",
            player: "played",
            ledger: (today) => [
                quests(addDays(today, -1), "digits:400", "run:500", "row:300"),
                quests(today, "digits:400", "mercy:120", "chunks:12"),
            ],
        },
        {
            name: "Quests, swap costs",
            player: "played",
            ledger: (today) => [
                quests(today, "digits:900", "mercy:120", "chunks:12"),
                { id: `reroll:${today}:1`, kind: "buy", coins: 0, items: ["easy", "learn:25", "0"] },
            ],
        },
        {
            name: "Quests, no connection",
            player: "played",
            account: { signedIn: true, mood: "away" },
            ledger: (today) => [quests(today, "digits:900", "run:300", "chunks:12")],
        },
        {
            name: "Quests, after a run",
            player: "month",
            ledger: (today) => [quests(today, "digits:40", "run:50", "row:600")],
            activity: { mode: "ranked" },
            typing: { to: 57, slips: 3 },
        },
    ],
    "How it works": [
        ...INTROS.map((intro): Scene => ({ name: `Intro, ${INTRO_NAMES[intro]}`, player: "month", intro })),
        { name: "All of them", player: "month", place: "howto" },
        { name: "Before the very first lesson", player: "new" },
    ],
    Chests: [
        { name: "Chest, Plain", player: "week", ledger: chests("plain", "plain", "plain"), chests: "first" },
        { name: "Chest, Silver", player: "week", ledger: chests("silver"), chests: "first" },
        { name: "Chest, Gold", player: "week", ledger: chests("gold"), chests: "first" },
        { name: "Chest, Prism", player: "week", ledger: chests("prism"), chests: "first" },
        { name: "Chest, Crown", player: "week", ledger: chests("crown"), chests: "first" },
        {
            name: "Chest, no connection",
            player: "week",
            account: { signedIn: true, mood: "away" },
            ledger: chests("silver"),
            chests: "first",
        },
        {
            name: "Inventory",
            player: "week",
            place: "inventory",
            ledger: chests("plain", "plain", "silver", "gold", "gold", "prism", "crown"),
        },
        { name: "Boosters", player: "week", place: "inventory", ledger: () => [OPENED] },
        {
            name: "Boosters, one on",
            player: "week",
            place: "inventory",
            ledger: () => [...chests("plain")(), OPENED, ...ON],
        },
        {
            name: "Boosters, no connection",
            player: "week",
            place: "inventory",
            account: { signedIn: true, mood: "away" },
            ledger: () => [OPENED],
        },
        {
            name: "Boosters, a doubled run",
            player: "week",
            ledger: () => ON,
            activity: { mode: "ranked" },
            typing: { to: 57, slips: 3 },
        },
        { name: "Inventory, empty", player: "week", place: "inventory" },
        {
            name: "Chest, something to wear",
            player: "week",
            // What it holds is settled already, with one tap left.
            ledger: () => [
                ...chests("crown")(),
                {
                    id: "open:dev",
                    kind: "claim",
                    coins: 750,
                    items: ["ups:000", wearItem("wizard"), wearItem("keys-gold")],
                },
            ],
            tapped: 2,
            chests: "first",
        },
        {
            name: "Chests, all at once",
            player: "week",
            ledger: chests("plain", "plain", "silver", "gold", "gold", "prism"),
            chests: "all",
        },
    ],
    Achievements: [
        { name: "Achievements", player: "month", place: "achievements" },
        { name: "Achievements, first week", player: "week", place: "achievements" },
        { name: "Achievements, first visit", player: "new", place: "achievements" },
        { name: "Achievements, a year in", player: "year", place: "achievements" },
    ],
    Medals: [
        { name: "Profile, every medal", player: "medals", place: "profile" },
        { name: "Profile, first medals", player: "week", place: "profile" },
        { name: "Path, every medal", player: "medals", tab: "learn" },
        {
            name: "A better medal",
            player: "near",
            activity: { mode: "practice", chunk: 1 },
            typing: { to: "end" },
        },
        {
            name: "Three better medals",
            player: "near",
            activity: { mode: "ranked" },
            typing: { to: 310, slips: 3 },
        },
        {
            name: "Ten better medals",
            player: "near",
            activity: { mode: "ranked" },
            typing: { to: 1010, slips: 3 },
        },
    ],
    Wardrobe: [
        { name: "Wardrobe", player: "month", place: "wardrobe" },
        {
            name: "Wardrobe, dressed",
            player: "month",
            place: "wardrobe",
            ledger: () => CLOTHES,
            worn: { head: "cap", eyes: "glasses", neck: "bow", band: "band-red-hot", keys: "keys-ocean" },
        },
        {
            name: "Wardrobe, no connection",
            player: "month",
            place: "wardrobe",
            account: { signedIn: true, mood: "away" },
            ledger: () => CLOTHES,
        },
        {
            name: "Wardrobe, everything owned",
            player: "month",
            place: "wardrobe",
            ledger: () => EVERYTHING,
            worn: { head: "halo", eyes: "stars", neck: "cape", paw: "pie", shape: "shape-round" },
        },
        ...ITEMS.flatMap(({ id, slot }): Scene[] => {
            const worn = {
                ledger: () => EVERYTHING,
                ...(isWornSlot(slot) ? { worn: { [slot]: id } } : { picture: id }),
            };

            switch (slot) {
                case "keys":
                case "shape":
                    return [
                        {
                            name: `Lesson, ${id}`,
                            player: "new",
                            ...worn,
                            activity: { mode: "learn", chunk: 1, section: 0 },
                        },
                    ];
                case "digits":
                    return [
                        {
                            name: `Ranked, ${id}`,
                            player: "month",
                            ...worn,
                            activity: { mode: "ranked" },
                            typing: { to: 90, slips: 1 },
                        },
                    ];
                case "path":
                    return [{ name: `Path, ${id}`, player: "month", tab: "learn", goal: 1950, ...worn }];
                case "share":
                    return [{ name: `Profile, ${id}`, player: "month", place: "profile", ...worn }];
                default:
                    return [];
            }
        }),
    ],
    Stats: [
        { name: "Stats, a year in", player: "year", tab: "stats" },
        { name: "Stats, first week", player: "week", tab: "stats" },
    ],
    Profile: [
        { name: "Profile", player: "month", place: "profile", goal: 2500 },
        { name: "The way to your goal", player: "climber", place: "goal", goal: 2500, flags: [100, 500] },
        { name: "The way, goal reached", player: "climber", place: "goal", goal: 1600, flags: [100, 500] },
        { name: "The way, first week", player: "week", place: "goal", goal: 500, flags: [100] },
        { name: "The way, first goal reached", player: "week", place: "goal", goal: 125, flags: [50] },
        { name: "The way, no run yet", player: "first", place: "goal" },
        { name: "The way, all recited", player: "kept", place: "goal", goal: 2000 },
        { name: "The way, all 100,000", player: "all", place: "goal", goal: 100_000, flags: [1000] },
        { name: "The way, a year", player: "streak", place: "goal", goal: 1500, flags: [100, 750, 1000] },
        { name: "Profile, goal reached", player: "month", place: "profile", goal: 100 },
        { name: "Profile, first week", player: "week", place: "profile" },
        { name: "Profile, no run yet", player: "first", place: "profile" },
        {
            name: "Profile, everything owned",
            player: "month",
            place: "profile",
            goal: 2500,
            ledger: () => EVERYTHING,
        },
        { name: "Profile, large numbers", player: "all", place: "profile", goal: 100_000 },
        {
            name: "Profile, signed in",
            player: "month",
            place: "profile",
            account: { signedIn: true, unsent: 3, mood: "away" },
        },
        { name: "Level road", player: "month", place: "levels" },
        { name: "Level road, a year in", player: "year", place: "levels" },
        { name: "Settings", player: "month", place: "settings" },
        { name: "Keyboard", player: "month", place: "keyboard" },
        { name: "Path with a goal", player: "month", tab: "learn", goal: 1950 },
        { name: "Path, goal in this chunk", player: "month", tab: "learn", goal: 1780 },
        { name: "Path, goal reached", player: "month", tab: "learn", goal: 1600 },
        { name: "Free, with a goal", player: "month", place: "free", goal: 2500 },
    ],
    Lessons: [
        { name: "Very first", player: "new", activity: { mode: "learn", chunk: 1, section: 0 } },
        { name: "Warm-up first", player: "month", activity: LAST },
        {
            name: "Section done",
            player: "week",
            activity: { mode: "learn", chunk: 4, section: 1 },
            typing: { to: "end" },
        },
        { name: "Practice", player: "ready", activity: { mode: "practice", chunk: 18 } },
    ],
    Runway: [
        {
            name: "Runway, typing ahead",
            player: "month",
            activity: { mode: "ranked" },
            input: "runway",
            typing: { to: 34, ahead: 12 },
        },
        {
            name: "Runway, found wrong",
            player: "month",
            activity: { mode: "ranked" },
            input: "runway",
            typing: { to: 34, slips: 1, ahead: 7 },
        },
        { name: "Runway, lesson", player: "month", activity: LAST, input: "runway" },
        {
            name: "Runway, section done",
            player: "week",
            activity: { mode: "learn", chunk: 4, section: 1 },
            input: "runway",
            typing: { to: "end" },
        },
        {
            name: "Runway, perfect pass",
            player: "ready",
            activity: PASS,
            input: "runway",
            typing: { to: 62, slips: 1 },
        },
    ],
    Practice: [
        { name: "Look up digits", player: "month", place: "digits" },
        { name: "Review, setup", player: "month", place: "review" },
        { name: "Review, first short one", player: "month", activity: REVIEW, typing: { to: 103 } },
        { name: "Review, flawless", player: "month", activity: REVIEW, typing: { to: "end" } },
        { name: "Sequence, setup", player: "month", place: "sequence" },
        { name: "Sequence, typing", player: "month", activity: sequence(10), typing: { to: 23, slips: 1 } },
        { name: "Sequence, all right", player: "month", activity: sequence(5), typing: { to: "end" } },
        { name: "Free, setup", player: "month", place: "free" },
        { name: "Free, typing", player: "month", activity: free(1700, 1800), typing: { to: 60, slips: 1 } },
        { name: "Free, goal", player: "month", activity: free(0, 50), typing: { to: 50 } },
        { name: "Free, past the goal", player: "month", activity: free(0, 50), typing: { to: 62 } },
    ],
    Account: [
        {
            name: "First session, then sign-in",
            player: "new",
            activity: { mode: "learn", chunk: 1, section: 0 },
            typing: { to: "end" },
        },
        { name: "Sign-in, asked once", player: "week", place: "invite" },
        { name: "Reminders, asked once", player: "week", place: "nudge" },
        { name: "Sign-in, from the portrait", player: "week", place: "account" },
        { name: "Sign-in, blocked", player: "week", place: "account", account: { problem: "blocked" } },
        { name: "All saved", player: "month", place: "account", account: { signedIn: true } },
        { name: "No connection", player: "month", account: { signedIn: true, unsent: 3, mood: "away" } },
        { name: "Refused", player: "month", account: { signedIn: true, unsent: 3, mood: "refused" } },
        {
            name: "Sign in again",
            player: "month",
            place: "account",
            account: { signedIn: true, unsent: 1, mood: "locked" },
        },
        { name: "Two sets of groups", player: "month", account: { signedIn: true, clash: 18 } },
        { name: "Deleted elsewhere", player: "month", account: { signedIn: true, deleted: true } },
    ],
    "Perfect pass": [
        { name: "Offer", player: "month", activity: LAST, typing: { to: "end" } },
        { name: "Start", player: "ready", activity: PASS },
        { name: "Five to go", player: "ready", activity: PASS, typing: { to: 95 } },
        { name: "Slip", player: "ready", activity: PASS, typing: { to: 62, slips: 1 } },
        { name: "Passed", player: "ready", activity: PASS, typing: { to: "end" } },
        { name: "Group that slipped", player: "ready", activity: { mode: "mend", position: 1763 } },
        {
            name: "Offer, second try",
            player: "ready",
            activity: { mode: "mend", position: 1763 },
            typing: { to: "end" },
        },
    ],
    Drawings: [{ name: "All drawings", player: "month", drawings: true }],
    "Level and streak": [
        { name: "Level 8", player: "month", page: towards(8, 260) },
        { name: "Level 20", player: "month", page: towards(20, 400) },
        { name: "Level 100", player: "month", page: towards(100, 900) },
        { name: "Level 1,000", player: "month", page: towards(1000, 900) },
        {
            name: "Your goal, just reached",
            player: "week",
            goal: 125,
            flags: [50],
            page: { kind: "goal", at: 125, from: 84, to: 130 },
        },
        {
            name: "Your goal, a step closer",
            player: "week",
            goal: 200,
            flags: [50],
            page: { kind: "goal", at: 200, from: 84, to: 130 },
        },
        {
            name: "Your goal, a few digits closer",
            player: "climber",
            goal: 2500,
            flags: [100, 500],
            page: { kind: "goal", at: 2500, from: 1604, to: 1612 },
        },
        {
            name: "Your goal, a shorter run",
            player: "week",
            goal: 200,
            flags: [50],
            page: { kind: "goal", at: 200, from: 130, to: 130, run: 112 },
        },
        {
            name: "Your goal, far closer",
            player: "climber",
            goal: 2500,
            flags: [100, 500],
            page: { kind: "goal", at: 2500, from: 41, to: 1612 },
        },
        { name: "Seven levels", player: "month", page: towards(4, 4200) },
        { name: "Past level 100", player: "month", page: towards(97, 38_000) },
        { name: "Thirty levels", player: "month", page: towards(4, 40_000) },
        ...[1, 2, 7, 30, 100, 365, 1000].map(
            (days): Scene => ({ name: `Day ${days}`, player: "month", page: { kind: "streak", days } }),
        ),
        { name: "Something earned", player: "month", page: { kind: "earned", items: ["wings"] } },
        { name: "Keys earned", player: "month", page: { kind: "earned", items: ["shape-honeycomb"] } },
        {
            name: "Three things earned",
            player: "month",
            page: { kind: "earned", items: ["book", "shape-bear", "digits-brush"] },
        },
        {
            name: "Five things earned",
            player: "month",
            page: {
                kind: "earned",
                items: ["ribbon", "book", "shape-honeycomb", "digits-brush", "pixel"],
            },
        },
        { name: "Day 5, one frozen", player: "month", page: { kind: "streak", days: 5, frozen: [1] } },
        { name: "Day 120, two frozen", player: "month", page: { kind: "streak", days: 120, frozen: [1, 2] } },
        { name: "Streak page", player: "month", place: "streak", ledger: () => RICH },
        { name: "Streak page, done today", player: "played", place: "streak" },
        { name: "Streak page, first week", player: "week", place: "streak" },
        { name: "Streak page, a year", player: "streak", place: "streak", ledger: held(4) },
        { name: "Streak page, kept by a freeze", player: "kept", place: "streak" },
        { name: "Streak page, just lost", player: "lost", place: "streak" },
        { name: "A lost streak", player: "lost", lost: true },
        { name: "Streak page, first visit", player: "new", place: "streak" },
        {
            name: "Streak page, no connection",
            player: "month",
            place: "streak",
            ledger: () => RICH,
            account: { signedIn: true, mood: "away" },
        },
        { name: "Today, kept by a freeze", player: "kept" },
        { name: "Stats, a frozen day", player: "kept", tab: "stats" },
    ],
    Checkpoint: [
        { name: "Start", player: "checkpoint", activity: { mode: "checkpoint", index: 0 } },
        {
            name: "Passed",
            player: "checkpoint",
            activity: { mode: "checkpoint", index: 0 },
            typing: { to: "end" },
        },
        {
            name: "Failed",
            player: "checkpoint",
            activity: { mode: "checkpoint", index: 0 },
            typing: { to: 30, slips: 3 },
        },
        { name: "The first 1,000", player: "month", page: { kind: "checkpoint", index: 0 } },
        { name: "The second 1,000", player: "month", page: { kind: "checkpoint", index: 1 } },
        { name: "All 100,000", player: "all", page: { kind: "checkpoint", index: 99 } },
    ],
    "No Mercy": [
        { name: "Room, Ranked", player: "month", place: "room" },
        { name: "Room, No Mercy", player: "month", place: "mercy" },
        { name: "Room, never played", player: "new", place: "mercy" },
        { name: "Typing", player: "month", activity: { mode: "mercy" }, typing: { to: 48 } },
        { name: "Beaten", player: "week", activity: { mode: "mercy" }, typing: { to: 131, slips: 1 } },
    ],
    "A friend's challenge": [
        { name: "Invite", player: "month", link: "/beat/412?by=Maya" },
        { name: "Invite, No Mercy, no name", player: "month", link: "/beat/120/no-mercy" },
        { name: "Invite, first visit", player: "new", link: "/beat/100000?by=WWWWWWWWWWWWWWWWWWWW" },
        {
            name: "Challenge beaten",
            player: "week",
            link: "/beat/100?by=Maya",
            activity: { mode: "ranked" },
            typing: { to: 146, slips: 3 },
        },
    ],
    "Runs from digit 1": [
        { name: "Show what you know", player: "new", activity: { mode: "place" }, typing: { to: 95 } },
        { name: "Ranked", player: "week", activity: { mode: "ranked" }, typing: { to: 20 } },
        ...[25, 50, 100, 250, 500, 1000].map(
            (inRow): Scene => ({
                name: `Ranked, about to have ${inRow} in a row`,
                player: "week",
                activity: { mode: "ranked" },
                typing: { to: inRow - 1 },
            }),
        ),
        {
            name: "Ranked, about to reach your goal",
            player: "week",
            goal: 150,
            activity: { mode: "ranked" },
            typing: { to: 140 },
        },
        {
            name: "Ranked, about to pass your best",
            player: "week",
            goal: 200,
            activity: { mode: "ranked" },
            typing: { to: 146 },
        },
        {
            name: "New best",
            player: "week",
            activity: { mode: "ranked" },
            typing: { to: 146, slips: 3 },
        },
        {
            name: "Several achievements",
            player: "new",
            activity: { mode: "ranked" },
            typing: { to: 130, slips: 3 },
        },
        {
            name: "No new best",
            player: "week",
            activity: { mode: "ranked" },
            typing: { to: 57, slips: 3 },
        },
        {
            name: "No new level",
            player: "month",
            activity: { mode: "ranked" },
            typing: { to: 57, slips: 3 },
        },
    ],
};
