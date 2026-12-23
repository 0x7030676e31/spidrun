import { type Activity, type Input, xpToReach } from "@spidrun/core";

import type { Place, Tab } from "../screens/home/Home";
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
    place?: Place | "invite";
    account?: PretendAccount;
    /** The player's own goal, in digits. */
    goal?: number;
    /** Which mode was picked last in the room. */
    mercy?: boolean;
    activity?: Activity;
    typing?: Typing;
    /** As picked in the settings when left out. */
    input?: Input;
    /** One page of a result on its own, with made-up numbers. */
    page?: { kind: "level"; xp: readonly [before: number, after: number] } | { kind: "streak"; days: number };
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
const LAST: Activity = { mode: "learn", chunk: 18, section: 3 };

export const SCENES: Record<string, readonly Scene[]> = {
    Home: [
        { name: "First visit", player: "new" },
        { name: "Today, first week", player: "week" },
        { name: "Today, a month in", player: "month" },
        { name: "Path", player: "month", tab: "learn" },
        { name: "Path, checkpoint next", player: "checkpoint", tab: "learn" },
        { name: "Path, at its end", player: "all", tab: "learn" },
        { name: "Ranked", player: "month", tab: "ranked" },
    ],
    Stats: [
        { name: "Stats, a year in", player: "year", tab: "stats" },
        { name: "Stats, first week", player: "week", tab: "stats" },
    ],
    Profile: [
        { name: "Profile", player: "month", place: "profile", goal: 2500 },
        { name: "Profile, goal reached", player: "month", place: "profile", goal: 100 },
        { name: "Profile, first week", player: "week", place: "profile" },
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
    ],
    "Level and streak": [
        { name: "XP, same level", player: "month", page: towards(8, 90) },
        { name: "Level 8", player: "month", page: towards(8, 260) },
        { name: "Level 20", player: "month", page: towards(20, 400) },
        { name: "Level 100", player: "month", page: towards(100, 900) },
        { name: "Seven levels", player: "month", page: towards(4, 4200) },
        ...[1, 2, 7, 30, 100, 365, 1000].map(
            (days): Scene => ({ name: `Day ${days}`, player: "month", page: { kind: "streak", days } }),
        ),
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
    ],
    "No Mercy": [
        { name: "Room, Ranked", player: "month", place: "room", mercy: false },
        { name: "Room, No Mercy", player: "month", place: "room", mercy: true },
        { name: "Room, never played", player: "new", place: "room", mercy: true },
        { name: "Typing", player: "month", activity: { mode: "mercy" }, typing: { to: 48 } },
        { name: "Beaten", player: "week", activity: { mode: "mercy" }, typing: { to: 131, slips: 1 } },
    ],
    "Runs from digit 1": [
        { name: "Show what you know", player: "new", activity: { mode: "place" }, typing: { to: 95 } },
        { name: "Ranked", player: "week", activity: { mode: "ranked" }, typing: { to: 20 } },
        {
            name: "New best",
            player: "week",
            activity: { mode: "ranked" },
            typing: { to: 146, slips: 3 },
        },
        {
            name: "No new best",
            player: "week",
            activity: { mode: "ranked" },
            typing: { to: 57, slips: 3 },
        },
    ],
};
