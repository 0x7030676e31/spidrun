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
