import type { Mode } from "../session/session";
import type { DayKey } from "../util/day";

/** A finished session as it is saved. It never changes; everything the app shows is worked out from these. */
export interface Run {
    /** The session's own id, so the same session can't be saved twice. */
    id: string;
    mode: Mode;
    /** The game day it was finished on, and the moment. */
    day: DayKey;
    at: number;
    /** First and last digit typed right. */
    from: number;
    to: number;
    /** First key to the end, or null when it was interrupted. */
    ms: number | null;
    slips: number[];
    splits: number[];
    /** The day's goal when it was played; null in modes that don't count toward it. */
    goal: number | null;
    /** What it paid, in hundredths. Kept, so a later change of balance never rewrites the past. */
    xp: number;
    coins: number;
}

/** Runs from the first digit that set records, count for the goal and keep the streak. */
export function isRanked(mode: Mode): mode is "ranked" | "mercy" {
    return mode === "ranked" || mode === "mercy";
}
