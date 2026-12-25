import type { Tier } from "../rewards/chests";

export interface Level {
    level: number;
    /** XP into this level, and what the whole level needs. */
    into: number;
    needs: number;
}

/** XP from `level` to the next one. */
export function levelCost(level: number): number {
    return 400 + 50 * (level - 1);
}

/** All the XP needed to reach `level` from nothing. */
export function xpToReach(level: number): number {
    const steps = level - 1;

    return 400 * steps + 25 * steps * (steps - 1);
}

export function levelAt(xp: number): Level {
    // Solves xpToReach for the level, then steps past any rounding.
    let level = Math.max(1, Math.floor((Math.sqrt(375 ** 2 + 100 * xp) - 375) / 50));

    while (xpToReach(level + 1) <= xp) {
        level++;
    }

    return { level, into: xp - xpToReach(level), needs: levelCost(level) };
}

/** One bar on the way up: the XP in it before and after. */
export interface LevelFill {
    level: number;
    from: number;
    to: number;
    needs: number;
}

/** The way from one level to another, a bar for each level passed. Empty when nothing was earned. */
export function fillsBetween(before: Level, after: Level): LevelFill[] {
    return Array.from({ length: after.level - before.level + 1 }, (_, i): LevelFill => {
        const level = before.level + i;
        const needs = levelCost(level);

        return {
            level,
            needs,
            from: i === 0 ? before.into : 0,
            to: level === after.level ? after.into : needs,
        };
    }).filter(({ from, to }) => to > from);
}

/** What reaching a level pays, once. */
export interface LevelPay {
    coins: number;
    chests: readonly Tier[];
}

const LEVEL_COINS = 20;

/** Every tenth level brings a chest too, and every hundredth a better one. */
export function levelPay(level: number): LevelPay {
    return {
        coins: level < 2 ? 0 : LEVEL_COINS,
        chests: level % 100 === 0 ? ["prism"] : level % 10 === 0 ? ["silver"] : [],
    };
}

/** All the coins of the levels up to this one. */
export const levelCoins = (level: number): number => LEVEL_COINS * (level - 1);
