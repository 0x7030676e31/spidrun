import { chunkIndexOf, chunkRange } from "../chunks/chunks";
import type { RunMode, RunRecord } from "../run/types";
import { creditedDigits, type LevelGain, levelGain, xpOfRun } from "./level";

export interface MasteryTier {
    name: string;
    points: number;
    /** Paid once, when a chunk reaches the tier. */
    decimals: number;
}

export const MASTERY_TIERS: readonly MasteryTier[] = [
    { name: "Bronze", points: 300, decimals: 20 },
    { name: "Silver", points: 1000, decimals: 50 },
    { name: "Gold", points: 3000, decimals: 100 },
    { name: "Emerald", points: 10_000, decimals: 200 },
    { name: "Diamond", points: 30_000, decimals: 500 },
    { name: "Amethyst", points: 60000, decimals: 750 },
    { name: "Ruby", points: 100000, decimals: 1000 },
    { name: "Sapphire", points: 160000, decimals: 1500 },
    { name: "Crown", points: 250000, decimals: 2500 },
];

// Sequence and challenge prompts are scattered digits, not a range, so they only give XP.
/** Modes whose runs type one unbroken range of digits. */
export const RANGE_MODES: ReadonlySet<RunMode> = new Set<RunMode>([
    "ranked",
    "practice",
    "learn",
    "review",
    "legendary",
    "noMercy",
]);

/** Points per chunk: each run adds its correct digits that fell inside the chunk; a lesson gives its chunk one pass. */
export function masteryPoints(runs: readonly RunRecord[]): Map<number, number> {
    const points = new Map<number, number>();
    const add = (chunk: number, n: number): void => {
        if (n > 0) {
            points.set(chunk, (points.get(chunk) ?? 0) + n);
        }
    };

    for (const run of runs) {
        if (run.mode === "lesson" && run.chunkTarget !== null) {
            add(run.chunkTarget, creditedDigits(run));
            continue;
        }

        if (!RANGE_MODES.has(run.mode) || run.endPos < run.startDigit) {
            continue;
        }

        for (let chunk = chunkIndexOf(run.startDigit); chunk <= chunkIndexOf(run.endPos); chunk++) {
            const range = chunkRange(chunk);

            add(chunk, Math.min(run.endPos, range.to) - Math.max(run.startDigit, range.from) + 1);
        }
    }

    return points;
}

/** Index into MASTERY_TIERS of the highest tier reached, or -1. */
export function masteryTier(points: number): number {
    let reached = -1;

    MASTERY_TIERS.forEach((tier, i) => {
        if (points >= tier.points) {
            reached = i;
        }
    });

    return reached;
}

export function masteryDecimals(points: ReadonlyMap<number, number>): number {
    let total = 0;

    for (const p of points.values()) {
        for (let i = 0; i <= masteryTier(p); i++) {
            total += MASTERY_TIERS[i]?.decimals ?? 0;
        }
    }

    return total;
}

export function bestChunks(
    points: ReadonlyMap<number, number>,
    count: number,
): { chunk: number; points: number; tier: number }[] {
    return [...points]
        .sort(([ca, pa], [cb, pb]) => pb - pa || ca - cb)
        .slice(0, count)
        .map(([chunk, p]) => ({ chunk, points: p, tier: masteryTier(p) }));
}

export function masteryCounts(points: ReadonlyMap<number, number>): number[] {
    const counts = MASTERY_TIERS.map(() => 0);
    for (const value of points.values()) {
        const i = masteryTier(value);
        if (i >= 0) counts[i] = (counts[i] ?? 0) + 1;
    }
    return counts;
}
export interface MasteryGain {
    chunk: number;
    tier: MasteryTier;
    before: number;
    after: number;
}
export function masteryGains(before: ReadonlyMap<number, number>, record: RunRecord): MasteryGain[] {
    const gains: MasteryGain[] = [];
    for (const [chunk, delta] of masteryPoints([record])) {
        const start = before.get(chunk) ?? 0;
        for (const tier of MASTERY_TIERS)
            if (start < tier.points && start + delta >= tier.points)
                gains.push({ chunk, tier, before: start, after: start + delta });
    }
    return gains;
}
export function runGain(xp: number, points: ReadonlyMap<number, number>, record: RunRecord): LevelGain {
    return { ...levelGain(xp, xpOfRun(record)), mastery: masteryGains(points, record) };
}
