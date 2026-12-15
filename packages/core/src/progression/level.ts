import { noMercyXp } from "../run/meter";
import type { RunRecord } from "../run/types";
import type { MasteryGain } from "./mastery";

export const LEVELS_PER_BADGE_CUT = 100;
export const LEVELS_PER_BADGE_COLOR = 10;
export const BADGE_FINAL_CUT = 10;
export const BADGE_PRESTIGE_START = 8;

export type BadgeChange = "color" | "cut";

export interface Badge {
    cut: number;
    band: number;
    opal: boolean;
}

/** Where XP stands: the level, the XP into it and the XP the next level needs. */
export interface LevelProgress {
    level: number;
    into: number;
    needed: number;
}

/** What one run's XP did to the level. */
export interface LevelGain {
    mastery?: MasteryGain[];
    xp: number;
    before: LevelProgress;
    after: LevelProgress;
    /** Paid by the levels reached. */
    decimals: number;
    /** A new badge colour or shape was reached. */
    rankUp: boolean;
}

const FIRST_LEVEL_XP = 100;
const XP_STEP = 12;
const LEVEL_DECIMALS = 10;
const BADGE_LEVEL_DECIMALS = 100;

/**
 * The digits a run is credited with. A lesson has its pieces typed back many times with the answer just shown,
 * so it counts as one pass over its range; otherwise repeating one lesson would outpay recall.
 */
export function creditedDigits(run: RunRecord): number {
    return run.mode === "lesson"
        ? Math.min(run.digits, Math.max(0, run.endPos - run.startDigit + 1))
        : run.digits;
}

/** A run's XP: its credited digits, with No mercy's multiplier on top. */
export function xpOfRun(run: RunRecord): number {
    return run.mode === "noMercy" ? noMercyXp(run.digits) : creditedDigits(run);
}

/** Every correct digit ever typed, in any mode, a lesson as one pass, No mercy multiplied. */
export function xpOf(runs: readonly RunRecord[]): number {
    return runs.reduce((sum, run) => sum + xpOfRun(run), 0);
}

/** XP to go from `level` to the next one. */
export function xpForLevel(level: number): number {
    return FIRST_LEVEL_XP + XP_STEP * (level - 1);
}

/** The level reached with this much XP. */
export function levelOf(xp: number): LevelProgress {
    let level = 1;
    let into = xp;

    while (into >= xpForLevel(level)) {
        into -= xpForLevel(level);
        level += 1;
    }

    return { level, into, needed: xpForLevel(level) };
}

/** Decimals paid by the level-ups from level 1 to `level`. */
export function levelUpDecimals(level: number): number {
    let total = 0;

    for (let l = 2; l <= level; l++) {
        total += l % 10 === 0 ? BADGE_LEVEL_DECIMALS : LEVEL_DECIMALS;
    }

    return total;
}

/** The gain from `xp` more on top of `xpBefore`. */
export function levelGain(xpBefore: number, xp: number): LevelGain {
    const before = levelOf(xpBefore);
    const after = levelOf(xpBefore + xp);

    return {
        xp,
        before,
        after,
        decimals: levelUpDecimals(after.level) - levelUpDecimals(before.level),
        rankUp: badgeChange(before.level, after.level) !== null,
    };
}

export function badgeChange(before: number, after: number): BadgeChange | null {
    if (after <= before) {
        return null;
    }

    if (Math.floor(after / LEVELS_PER_BADGE_CUT) > Math.floor(before / LEVELS_PER_BADGE_CUT)) {
        return "cut";
    }

    return Math.floor(after / LEVELS_PER_BADGE_COLOR) > Math.floor(before / LEVELS_PER_BADGE_COLOR)
        ? "color"
        : null;
}

export function badgeFor(level: number): Badge {
    const n = Math.max(0, Math.floor(level));
    const century = Math.floor(n / LEVELS_PER_BADGE_CUT);
    const opal = century >= BADGE_FINAL_CUT;
    const prestigeCuts = BADGE_FINAL_CUT - BADGE_PRESTIGE_START + 1;

    return {
        cut: opal ? BADGE_PRESTIGE_START + ((century - BADGE_PRESTIGE_START) % prestigeCuts) : century,
        band: Math.floor((n % LEVELS_PER_BADGE_CUT) / LEVELS_PER_BADGE_COLOR),
        opal,
    };
}
