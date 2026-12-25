import type { Run } from "../account/run";
import { chunkOf, chunkSpan } from "../learning/plan";
import { type Chest, chestsFrom, type Tier } from "../rewards/chests";
import { digitXp } from "./earning";

interface Step {
    id: string;
    /** The XP a learned chunk needs for it. */
    at: number;
    /** Paid once for each chunk that gets there. */
    coins: number;
    chests: readonly Tier[];
}

/** From the first to the best. */
export const MEDALS = [
    { id: "bronze", at: 0, coins: 0, chests: [] },
    { id: "silver", at: 1000, coins: 50, chests: [] },
    { id: "gold", at: 3000, coins: 100, chests: ["plain"] },
    { id: "emerald", at: 10_000, coins: 200, chests: ["silver"] },
    { id: "diamond", at: 30_000, coins: 500, chests: ["gold"] },
    { id: "amethyst", at: 60_000, coins: 750, chests: ["gold"] },
    { id: "ruby", at: 100_000, coins: 1000, chests: ["prism"] },
    { id: "sapphire", at: 160_000, coins: 1500, chests: ["prism", "prism"] },
    { id: "crown", at: 250_000, coins: 2500, chests: ["crown"] },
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

interface MedalPay {
    coins: number;
    chests: readonly Tier[];
}

/** What it pays to go from one medal to another, with every one on the way. */
function payBetween(from: MedalId, to: MedalId): MedalPay {
    const steps = STEPS.slice(medalRank(from) + 1, medalRank(to) + 1);

    return {
        coins: steps.reduce((sum, { coins }) => sum + coins, 0),
        chests: steps.flatMap(({ chests }) => chests),
    };
}

/** All the coins these medals have paid. */
export const medalCoins = (medals: readonly ChunkMedal[]): number =>
    medals.reduce((sum, { medal }) => sum + payBetween("bronze", medal).coins, 0);

/** All the chests these medals have brought. Each is named after its chunk and medal, so it is only there once. */
export const medalChests = (medals: readonly ChunkMedal[]): Chest[] =>
    medals.flatMap(({ chunk, medal }) =>
        STEPS.slice(0, medalRank(medal) + 1).flatMap(({ id, chests }) =>
            chestsFrom(`medal:${chunk}:${id}`, chests),
        ),
    );

/** The chest for typing a chunk from memory in one go. */
export const passChest = (chunk: number): Chest => ({ id: `pass:${chunk}`, tier: "silver" });

/** One for each chunk that was learned by its perfect pass, and none for those known before. */
export const passChests = (runs: readonly Run[]): Chest[] =>
    [...new Set(runs.filter(({ mode }) => mode === "pass").flatMap(({ learned }) => learned))].map(passChest);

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

export function raisePay(raises: readonly Raise[]): MedalPay {
    const all = raises.map(({ from, to }) => payBetween(from, to));

    return {
        coins: all.reduce((sum, { coins }) => sum + coins, 0),
        chests: all.flatMap(({ chests }) => chests),
    };
}
