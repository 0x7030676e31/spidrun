import { type Chest, chestsFrom, type Tier } from "../rewards/chests";
import { addDays, type DayKey } from "../util/day";

/** What a streak brings on one of its days, once ever. The headbands are with the other things to wear. */
export interface StreakStep {
    days: number;
    coins: number;
    chests: readonly Tier[];
    freezes: number;
}

export const STREAK_STEPS: readonly StreakStep[] = [
    { days: 7, coins: 0, chests: [], freezes: 1 },
    { days: 30, coins: 100, chests: ["gold"], freezes: 1 },
    { days: 100, coins: 500, chests: ["prism"], freezes: 0 },
    { days: 365, coins: 1000, chests: ["crown"], freezes: 0 },
    { days: 1000, coins: 2000, chests: ["crown"], freezes: 0 },
];

/** Every hundredth day after the first one. */
const HUNDRED = 100;

/** What day `days` of a streak brings, or null. */
export function streakStep(days: number): StreakStep | null {
    const step = STREAK_STEPS.find((one) => one.days === days);

    if (step || days < HUNDRED || days % HUNDRED !== 0) {
        return step ?? null;
    }

    return { days, coins: 250, chests: ["prism"], freezes: 0 };
}

/** The first one that `longest` days didn't reach. */
export function streakStepAfter(longest: number): StreakStep {
    let days = longest + 1;
    let step = streakStep(days);

    while (!step) {
        days++;
        step = streakStep(days);
    }

    return step;
}

function stepsUpTo(longest: number): StreakStep[] {
    return Array.from({ length: longest }, (_, i) => streakStep(i + 1)).filter((step) => step !== null);
}

/** All the coins streaks have paid, when the longest was this long. */
export const streakCoins = (longest: number): number =>
    stepsUpTo(longest).reduce((sum, { coins }) => sum + coins, 0);

/** All the chests streaks have brought. */
export const streakChests = (longest: number): Chest[] =>
    stepsUpTo(longest).flatMap(({ days, chests }) => chestsFrom(`streak:${days}`, chests));

export interface Streak {
    /** Days that reached their goal, up to today. Today only adds to it; it isn't lost until the day is over. */
    days: number;
    /** The most there ever were. */
    longest: number;
    /** The last one, if it is over and none began since: how long it was, and the missed day that ended it. */
    ended: { days: number; day: DayKey } | null;
    /** Missed days that took a freeze. They keep the streak and don't add to it. */
    forgiven: ReadonlySet<DayKey>;
    /** Those that are left. */
    freezes: number;
}

/**
 * Goes through all days in order, so it comes out the same whatever order the runs arrive in: when a day turns out to
 * be done after all, its freeze is there again. `got` is the day each freeze came on.
 */
export function streakOf(done: ReadonlySet<DayKey>, got: readonly DayKey[], today: DayKey): Streak {
    const forgiven = new Set<DayKey>();
    let days = 0;
    let longest = 0;
    let ended: Streak["ended"] = null;
    let won = 0;
    let next = "";

    /** Goes from `next` to the day before `end`. All of these were missed. */
    const miss = (end: DayKey): void => {
        while (days > 0 && next < end) {
            const held = won + got.filter((day) => day <= next).length - forgiven.size;

            if (held > 0) {
                forgiven.add(next);
                next = addDays(next, 1);
            } else {
                ended = { days, day: next };
                days = 0;
            }
        }
    };

    for (const day of [...done].filter((one) => one <= today).sort()) {
        miss(day);
        days++;
        next = addDays(day, 1);

        if (days > longest) {
            longest = days;
            won += streakStep(days)?.freezes ?? 0;
        }
    }

    miss(today);

    return {
        days,
        longest,
        ended: days > 0 ? null : ended,
        forgiven,
        freezes: won + got.length - forgiven.size,
    };
}
