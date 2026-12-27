import type { Run } from "../account/run";
import { chunkOf, chunkSpan } from "../learning/plan";
import type { Chest } from "../rewards/chests";
import { digitXp } from "./earning";

interface Step {
    id: string;
    /** The XP a learned chunk needs for it. */
    at: number;
}

/** From the first to the best. */
export const MEDALS = [
    { id: "bronze", at: 0 },
    { id: "silver", at: 1000 },
    { id: "gold", at: 3000 },
    { id: "emerald", at: 10_000 },
    { id: "diamond", at: 30_000 },
    { id: "amethyst", at: 60_000 },
    { id: "ruby", at: 100_000 },
    { id: "sapphire", at: 160_000 },
    { id: "crown", at: 250_000 },
] as const satisfies readonly Step[];

export type MedalId = (typeof MEDALS)[number]["id"];
export type MedalStep = Step & { id: MedalId };

const STEPS: readonly MedalStep[] = MEDALS;

/** 0 for the first medal. */
export const medalRank = (medal: MedalId): number => STEPS.findIndex(({ id }) => id === medal);

/** The one after it, or null for the last. */
export const medalAfter = (medal: MedalId): MedalStep | null => STEPS[medalRank(medal) + 1] ?? null;

function medalFor(xp: number): MedalId {
    return STEPS.reduce<MedalId>((best, { id, at }) => (xp >= at ? id : best), "bronze");
}

/** A learned chunk and what its digits earned since. */
export interface ChunkMedal {
    chunk: number;
    /** Whole XP. It goes on after the last medal. */
    xp: number;
    medal: MedalId;
}

/**
 * Every learned chunk, in order. Digits count from the first run after the one that proved the chunk, at the XP of
 * their mode: boosters and finished sections don't make a medal come sooner.
 */
export function medalsOf(runs: readonly Run[]): ChunkMedal[] {
    /** In hundredths. */
    const earned = new Map<number, number>();

    for (const run of [...runs].sort((a, b) => a.at - b.at)) {
        for (const [from, to] of run.earned) {
            for (let chunk = chunkOf(from); chunk <= chunkOf(to); chunk++) {
                const before = earned.get(chunk);
                const [first, last] = chunkSpan(chunk);

                if (before !== undefined) {
                    const digits = Math.min(to, last) - Math.max(from, first) + 1;
                    earned.set(chunk, before + digits * digitXp(run.mode));
                }
            }
        }

        for (const chunk of run.learned) {
            earned.set(chunk, earned.get(chunk) ?? 0);
        }
    }

    return [...earned]
        .map(([chunk, hundredths]): ChunkMedal => {
            const xp = Math.floor(hundredths / 100);

            return { chunk, xp, medal: medalFor(xp) };
        })
        .sort((a, b) => a.chunk - b.chunk);
}

/** The best rank any chunk has, 0 for the first medal and for none. */
export const bestRank = (medals: readonly ChunkMedal[]): number =>
    Math.max(0, ...medals.map(({ medal }) => medalRank(medal)));

const RANK_COINS = 25;

/** All the coins of medals. Each rank pays once, for the first chunk that gets there. */
export function medalCoins(medals: readonly ChunkMedal[]): number {
    const best = bestRank(medals);

    return (RANK_COINS * best * (best + 1)) / 2;
}

/** The chest for typing a chunk from memory in one go. */
export const passChest = (chunk: number): Chest => ({ id: `pass:${chunk}`, tier: "plain" });

/** One for each chunk that was learned by its perfect pass, and none for those known before. */
export const passChests = (runs: readonly Run[]): Chest[] =>
    [...new Set(runs.filter(({ mode }) => mode === "pass").flatMap(({ learned }) => learned))].map(passChest);

/** The chest for proving a thousand digits. `index` counts the checkpoints from 0. */
export const checkpointChest = (index: number): Chest => ({ id: `checkpoint:${index}`, tier: "silver" });

/** One for each checkpoint that was passed by its own run, and none for those known before. */
export const checkpointChests = (runs: readonly Run[]): Chest[] =>
    [
        ...new Set(
            runs.filter(({ mode }) => mode === "checkpoint").flatMap(({ checkpoints }) => checkpoints),
        ),
    ].map(checkpointChest);

/** A chunk that went up. */
export interface Raise {
    chunk: number;
    from: MedalId;
    to: MedalId;
}

/** The chunks that went up between two moments, the best medal last. One that was just learned isn't there. */
export function raisedIn(before: readonly ChunkMedal[], after: readonly ChunkMedal[]): Raise[] {
    const were = new Map(before.map(({ chunk, medal }) => [chunk, medal]));

    return after
        .flatMap(({ chunk, medal }): Raise[] => {
            const from = were.get(chunk);

            return from !== undefined && from !== medal ? [{ chunk, from, to: medal }] : [];
        })
        .sort((a, b) => medalRank(a.to) - medalRank(b.to) || b.chunk - a.chunk);
}

/** The coins that came with better medals between two moments. */
export const raisePay = (before: readonly ChunkMedal[], after: readonly ChunkMedal[]): number =>
    medalCoins(after) - medalCoins(before);
