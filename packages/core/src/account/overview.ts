import { daysDone, goalOn, streakOn } from "../days/goal";
import { type Learning, learningOf } from "../learning/progress";
import { type Recall, recallOf } from "../learning/recall";
import { type Level, levelAt } from "../progression/level";
import type { DayKey } from "../util/day";
import { isRanked, type Run } from "./run";

/** Runs from digit 1 to look back on, in each mode. */
const RECENT = 7;

/** The numbers every screen shows. Always worked out from the saved runs, never saved itself. */
export interface Overview {
    level: Level;
    coins: number;
    best: Record<"ranked" | "mercy", number>;
    /** How far the last few went, oldest first. */
    recent: Record<"ranked" | "mercy", number[]>;
    today: { day: DayKey; goal: number; best: number; done: boolean };
    streak: number;
    learning: Learning;
    /** What needs a review. */
    recall: Recall;
    /** Nothing was ever saved. */
    fresh: boolean;
}

export function overview(runs: readonly Run[], today: DayKey): Overview {
    const best = { ranked: 0, mercy: 0 };
    let xp = 0;
    let coins = 0;
    let bestToday = 0;

    for (const run of runs) {
        xp += run.xp;
        coins += run.coins;

        if (isRanked(run.mode)) {
            best[run.mode] = Math.max(best[run.mode], run.to);
            bestToday = run.day === today ? Math.max(bestToday, run.to) : bestToday;
        }
    }

    const done = daysDone(runs);
    const recent = (mode: "ranked" | "mercy"): number[] =>
        runs
            .filter((run) => run.mode === mode)
            .sort((a, b) => a.at - b.at)
            .slice(-RECENT)
            .map((run) => run.to);

    return {
        level: levelAt(Math.floor(xp / 100)),
        coins: Math.floor(coins / 100),
        best,
        recent: { ranked: recent("ranked"), mercy: recent("mercy") },
        today: { day: today, goal: goalOn(runs, today), best: bestToday, done: done.has(today) },
        streak: streakOn(done, today),
        learning: learningOf(runs),
        recall: recallOf(runs),
        fresh: runs.length === 0,
    };
}
