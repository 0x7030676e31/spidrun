import { noMercyXp } from "../run/meter";
import type { RunRecord } from "../run/types";

export type BadgeFrame = "circle" | "shield" | "hexagon" | "star" | "crest";

/** A rank badge's layers; a new badge (tier) every ten levels. */
export interface Badge {
    tier: number;
    /** The silhouette, one per hundred levels. */
    frame: BadgeFrame;
    /** The colour band, 0-9: one per ten levels within the hundred. */
    band: number;
    /** 0-3 gems, building up across the hundred. */
    gems: number;
    /** Extra rings on the last frame, one per hundred past it. */
    rings: number;
}

/** Where XP stands: the level, the XP into it and the XP the next level needs. */
export interface LevelProgress {
    level: number;
    into: number;
    needed: number;
}

/** What one run's XP did to the level. */
export interface LevelGain {
    xp: number;
    before: LevelProgress;
    after: LevelProgress;
    /** Paid by the levels reached. */
    decimals: number;
    /** A new badge: a tenth level was reached. */
    rankUp: boolean;
}

const FIRST_LEVEL_XP = 100;
const XP_STEP = 12;
const LEVEL_DECIMALS = 10;
const BADGE_LEVEL_DECIMALS = 100;
const FRAMES: readonly BadgeFrame[] = ["circle", "shield", "hexagon", "star", "crest"];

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
        rankUp: badgeFor(after.level).tier > badgeFor(before.level).tier,
    };
}

export function badgeFor(level: number): Badge {
    const tier = Math.floor(level / 10);
    const hundred = Math.floor(level / 100);
    const band = tier % 10;

    return {
        tier,
        frame: FRAMES[Math.min(hundred, FRAMES.length - 1)] ?? "circle",
        band,
        gems: Math.floor(band / 3),
        rings: Math.max(0, hundred - (FRAMES.length - 1)),
    };
}
