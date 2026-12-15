import { chunkIndexOf, chunkRange } from "../chunks/chunks";
import { type DaySummary, meetsTarget } from "../days/days";
import { countsAsRanked } from "../run/personalBest";
import type { RunRecord } from "../run/types";
import type { DayKey } from "../util/day";
import { fnv1a, mulberry32 } from "../util/rng";
import { RANGE_MODES } from "./mastery";

export type QuestKind = "digits" | "target" | "challenge" | "lesson" | "review" | "rankedRun" | "cleanChunk";

export interface Quest {
    kind: QuestKind;
    target: number;
}

/** 0 Plain, 1 Silver, 2 Gold, 3 Prism. */
export type ChestTier = 0 | 1 | 2 | 3;

export const QUESTS_PER_DAY = 3;
export const CHEST_TAPS = 3;
export const CHEST_DECIMALS: readonly number[] = [15, 40, 100, 250];

const UPGRADE_CHANCE = 0.3;
const TOP_TIER: ChestTier = 3;
const TARGETS: Record<QuestKind, readonly number[]> = {
    digits: [300, 500, 800],
    target: [1],
    challenge: [1],
    lesson: [1],
    review: [1],
    rankedRun: [50, 100],
    cleanChunk: [1],
};

/** The same three quests for everyone on a day; a seeded draw, so they can't be rerolled. */
export function dailyQuests(day: DayKey): Quest[] {
    const rng = mulberry32(fnv1a(`quests:${day}`));
    const kinds = Object.keys(TARGETS) as QuestKind[];

    for (let i = kinds.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [kinds[i], kinds[j]] = [kinds[j] as QuestKind, kinds[i] as QuestKind];
    }

    return kinds.slice(0, QUESTS_PER_DAY).map((kind) => {
        const options = TARGETS[kind];

        return { kind, target: options[Math.floor(rng() * options.length)] ?? 1 };
    });
}

/** Typed some whole chunk with no mistake inside it. */
function cleanWholeChunk(run: RunRecord): boolean {
    if (!RANGE_MODES.has(run.mode)) {
        return false;
    }

    for (let chunk = chunkIndexOf(run.startDigit); chunk <= chunkIndexOf(run.endPos); chunk++) {
        const range = chunkRange(chunk);
        const covered = run.startDigit <= range.from && run.endPos >= range.to;

        if (covered && !run.mistakes.some((pos) => pos >= range.from && pos <= range.to)) {
            return true;
        }
    }

    return false;
}

function wholeReview(run: RunRecord): boolean {
    return run.mode === "review" && run.chunkTarget !== null && run.endPos >= chunkRange(run.chunkTarget).to;
}

/** Progress from today's runs; `summary` is today's. */
export function questProgress(
    quest: Quest,
    today: readonly RunRecord[],
    summary: DaySummary,
): { value: number; done: boolean } {
    const count = (match: (run: RunRecord) => boolean): number => today.filter(match).length;
    const value = ((): number => {
        switch (quest.kind) {
            case "digits":
                return today.reduce((sum, run) => sum + run.digits, 0);
            case "target":
                return count(meetsTarget);
            case "challenge":
                return summary.challengePassed ? 1 : 0;
            case "lesson":
                return count((run) => run.mode === "lesson");
            case "review":
                return count(wholeReview);
            case "rankedRun":
                return Math.max(
                    0,
                    ...today.filter((run) => countsAsRanked(run.mode)).map((run) => run.digits),
                );
            case "cleanChunk":
                return count(cleanWholeChunk);
        }
    })();

    return { value, done: value >= quest.target };
}

/** The chest's tier after each tap; each tap may raise it by one. Fixed for a day and quest slot. */
export function chestTaps(day: DayKey, slot: number): ChestTier[] {
    return rollChest(`chest:${day}:${slot}`, 0);
}
export function rollChest(seed: string, minimum: ChestTier): ChestTier[] {
    const rng = mulberry32(fnv1a(seed));
    const taps: ChestTier[] = [];
    let tier: ChestTier = minimum;

    for (let i = 0; i < CHEST_TAPS; i++) {
        if (rng() < UPGRADE_CHANCE && tier < TOP_TIER) {
            tier = (tier + 1) as ChestTier;
        }

        taps.push(tier);
    }

    return taps;
}

export function chestDecimals(day: DayKey, slot: number): number {
    return CHEST_DECIMALS[chestTaps(day, slot).at(-1) ?? 0] ?? 0;
}
