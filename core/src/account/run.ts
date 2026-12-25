import type { Boosted } from "../rewards/boosters";
import type { Mode } from "../session/session";
import type { DayKey } from "../util/day";
import type { Span } from "../util/span";

/** A finished session as it is saved. It never changes; everything the app shows is worked out from these. */
export interface Run {
    /** The session's own id, so the same session can't be saved twice. */
    id: string;
    mode: Mode;
    /** Left out for Classic. */
    input?: "runway";
    /** The game day it was finished on, and the moment. */
    day: DayKey;
    at: number;
    /** First and last digit that counted. */
    from: number;
    to: number;
    /** First key to the end, or null when it was interrupted. */
    ms: number | null;
    slips: number[];
    splits: number[];
    /** The day's goal when it was played; null in modes that don't count toward it. */
    goal: number | null;
    /** Every stretch typed from memory without help, once for each time. These are the digits that paid. */
    earned: Span[];
    /** The stretches of those without a slip. Lessons are done by these. */
    clean: Span[];
    /** Groups the player peeked at while typing them. */
    aided: Span[];
    /** Digits that got the extra XP for a finished section. */
    bonus: Span[];
    /** Chunks learned and checkpoints passed by this run. Decided once, so new groups never take them back. */
    learned: number[];
    checkpoints: number[];
    /** What it paid, in hundredths. Kept, so a later change of balance never rewrites the past. */
    xp: number;
    /** The same. Digits don't pay coins any more, so only older runs have some. */
    coins: number;
    /** Left out when no booster was on. */
    boosted?: Boosted;
}

/** Runs from the first digit that set records, count for the goal and keep the streak. */
export function isRanked(mode: Mode): mode is "ranked" | "mercy" {
    return mode === "ranked" || mode === "mercy";
}
