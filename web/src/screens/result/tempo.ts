import type { Rank } from "./flood";

/** How long a bar fills for a level and how long the level is looked at then, in ms. */
export interface Beat {
    fill: number;
    hold: number;
    /** One of many. It goes by without gathering light first. */
    isBrief: boolean;
}

/** Up to so many levels have their whole moment each. */
const FEW = 2;
/** All the bars of a longer row together. */
const MOST = 5600;
/** By rank: a level on the way, and the last one. */
const HOLD = [420, 900, 1300, 1700] as const;
const LAST_HOLD = [420, 900, 1400, 1800] as const;
/** In a longer row only a larger level is stopped at, and all of these stops together are no longer than that. */
const STOP = [0, 1000, 1600, 2100] as const;
const STOPS = 4500;
/** A stop as long as this has room for a whole moment, and its bar then takes at least so long. */
const WHOLE = 800;
const APPROACH = 480;

const sum = (all: readonly number[]): number => all.reduce((so, one) => so + one, 0);

/**
 * The beat of a row of levels. A few take the time their own XP needs. Many go by in one long move: quicker toward the
 * middle, and slower again up to the last one, with a stop at every tenth on the way.
 */
export function beatsOf(levels: readonly { rank: Rank | 0; share: number }[]): Beat[] {
    const many = levels.length;
    const isLast = (i: number): boolean => i === many - 1;

    if (many <= FEW) {
        return levels.map(({ rank, share }, i) => ({
            fill: 900 + 1100 * share,
            hold: (isLast(i) ? LAST_HOLD : HOLD)[rank],
            isBrief: false,
        }));
    }

    const long = levels.map((_, i) => {
        const k = i / (many - 1);

        return 0.55 + 0.15 * Math.cos(2 * Math.PI * k) + 0.6 * k ** 4;
    });
    const room = Math.min(MOST, 1100 + 560 * (many - 1)) / sum(long);
    const stops = levels.map(({ rank }, i) => (isLast(i) ? 0 : STOP[rank]));
    const fits = Math.min(1, STOPS / Math.max(1, sum(stops)));

    return levels.map(({ rank }, i) => {
        const fill = room * (long[i] ?? 0);
        const hold = isLast(i) ? LAST_HOLD[rank] : fits * (stops[i] ?? 0);
        const isBrief = !isLast(i) && hold < WHOLE;

        return { fill: isBrief || isLast(i) ? fill : Math.max(APPROACH, fill), hold, isBrief };
    });
}
