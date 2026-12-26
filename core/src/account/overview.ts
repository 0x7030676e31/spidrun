import { digitsIn } from "../days/dayLog";
import { daysDone, goalOn, isLessonDone, reachesGoal } from "../days/goal";
import { type Stop, stopsOf } from "../days/journey";
import { type Streak, streakChests, streakCoins, streakOf } from "../days/streak";
import { type Learning, learningOf } from "../learning/progress";
import { type Recall, recallOf } from "../learning/recall";
import { type Level, levelAt, levelCoins, levelPay } from "../progression/level";
import { bestRank, type ChunkMedal, medalCoins, medalsOf, passChests } from "../progression/medals";
import { type Achievement, achievementsOf } from "../rewards/achievements";
import { type BoosterOffer, type Boosters, boosterOffer, boostersOf } from "../rewards/boosters";
import { type Chest, chestsFrom, claimedChests, openingId, TIERS } from "../rewards/chests";
import { freezesIn } from "../rewards/freezes";
import { type Entry, type Ledger, ledgerOf } from "../rewards/ledger";
import { type Quests, questsOf } from "../rewards/quests";
import { type Achieved, type ItemId, ownedOf } from "../rewards/wardrobe";
import type { DayKey } from "../util/day";
import { isRanked, type Run } from "./run";

/** Runs from digit 1 to look back on, in each mode. */
const RECENT = 7;

/** The numbers every screen shows. Always worked out from the saved runs and the ledger, never saved itself. */
export interface Overview {
    level: Level;
    coins: number;
    best: Record<"ranked" | "mercy", number>;
    /** The days the best ranked run went further, oldest first. */
    stops: readonly Stop[];
    /** How far the last few went, oldest first. */
    recent: Record<"ranked" | "mercy", number[]>;
    today: {
        day: DayKey;
        goal: number;
        best: number;
        /** Typed from memory, once for each time. */
        digits: number;
        /** What was done of the two that keep the streak. */
        reached: boolean;
        lesson: boolean;
        /** At least one of them. */
        done: boolean;
    };
    /** Every day that counts for the streak. */
    days: ReadonlySet<DayKey>;
    streak: number;
    /** The most days it ever had. */
    longest: number;
    /** The last one, if it is over and none began since. */
    ended: Streak["ended"];
    /** Missed days that took a freeze. */
    forgiven: ReadonlySet<DayKey>;
    /** Those that are left. */
    freezes: number;
    learning: Learning;
    /** The medal of every learned chunk, the first chunk first. */
    medals: readonly ChunkMedal[];
    /** What needs a review. */
    recall: Recall;
    quests: Quests;
    achievements: readonly Achievement[];
    /** Those waiting to be opened, the plainest first. */
    chests: readonly Chest[];
    boosters: Boosters;
    /** The booster for sale, unless there were enough of them today. */
    boosterOffer: BoosterOffer | null;
    /** What the player has from the shop, chests and feats. */
    owned: ReadonlySet<ItemId>;
    /** How far the player got, for what asks for a feat. */
    achieved: Achieved;
    /** Nothing was ever saved. */
    fresh: boolean;
}

interface Reached {
    runs: readonly Run[];
    level: number;
    longest: number;
}

/** Every chest the player was given and didn't open. Only those of quests and achievements have to be claimed. */
function chestsLeft({ runs, level, longest }: Reached, ledger: Ledger): Chest[] {
    const given = [...claimedChests(ledger), ...passChests(runs), ...streakChests(longest)];

    for (let ten = 10; ten <= level; ten += 10) {
        given.push(...chestsFrom(`level:${ten}`, levelPay(ten).chests));
    }

    return given
        .filter((chest) => !ledger.has(openingId(chest)))
        .sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier));
}

export function overview(runs: readonly Run[], today: DayKey, entries: readonly Entry[] = []): Overview {
    const ledger = ledgerOf(entries);
    const best = { ranked: 0, mercy: 0 };
    let xp = 0;
    let coins = 0;
    let bestToday = 0;
    let digitsToday = 0;

    for (const run of runs) {
        xp += run.xp;
        coins += run.coins;
        digitsToday += run.day === today ? digitsIn(run) : 0;

        if (isRanked(run.mode)) {
            best[run.mode] = Math.max(best[run.mode], run.to);
            bestToday = run.day === today ? Math.max(bestToday, run.to) : bestToday;
        }
    }

    const level = levelAt(Math.floor(xp / 100));
    const traded = entries.reduce((sum, entry) => sum + entry.coins, 0);
    const done = daysDone(runs);
    const { days, longest, ended, forgiven, freezes } = streakOf(done, freezesIn(entries), today);
    const learning = learningOf(runs);
    const medals = medalsOf(runs).slice(0, learning.learned);
    const recall = recallOf(runs);
    const recent = (mode: "ranked" | "mercy"): number[] =>
        runs
            .filter((run) => run.mode === mode)
            .sort((a, b) => a.at - b.at)
            .slice(-RECENT)
            .map((run) => run.to);

    const achieved: Achieved = {
        learned: learning.learned,
        best: Math.max(best.ranked, best.mercy),
        days: longest,
        level: level.level,
        rank: bestRank(medals),
    };

    return {
        level,
        // Two devices can have spent the same coins before one of them signed in.
        coins: Math.max(
            0,
            Math.floor(coins / 100) +
                levelCoins(level.level) +
                medalCoins(medals) +
                streakCoins(longest) +
                traded,
        ),
        best,
        stops: stopsOf(runs),
        recent: { ranked: recent("ranked"), mercy: recent("mercy") },
        today: {
            day: today,
            goal: goalOn(runs, today),
            best: bestToday,
            digits: digitsToday,
            reached: runs.some((run) => run.day === today && reachesGoal(run)),
            lesson: runs.some((run) => run.day === today && isLessonDone(run)),
            done: done.has(today),
        },
        days: done,
        streak: days,
        longest,
        ended,
        forgiven,
        freezes,
        learning,
        medals,
        recall,
        quests: questsOf(runs, ledger, today),
        achievements: achievementsOf(runs, ledger, {
            learned: learning.learned,
            reviews: recall.reviews,
            kept: recall.kept,
        }),
        chests: chestsLeft({ runs, level: level.level, longest }, ledger),
        boosters: boostersOf(runs, ledger),
        boosterOffer: boosterOffer(ledger, today),
        owned: ownedOf(ledger, achieved),
        achieved,
        fresh: runs.length === 0,
    };
}
