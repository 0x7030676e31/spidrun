import { MASTERY_TIERS, type MasteryGain } from "./mastery";
import { CHEST_DECIMALS, CHEST_TAPS, type ChestTier, rollChest } from "./quests";
export type RewardTier = ChestTier | 4;
export interface MasteryClaim {
    key: string;
    decimals: number;
}
export interface MasteryChest extends MasteryClaim {
    minimum: RewardTier;
    taps: RewardTier[];
    chunk: number;
}
const rewards: Readonly<Record<string, readonly RewardTier[]>> = {
    Gold: [0],
    Emerald: [1],
    Diamond: [2],
    Amethyst: [2],
    Ruby: [3],
    Sapphire: [3, 3],
    Crown: [4],
};
export function chestsForGain({ chunk, tier }: Pick<MasteryGain, "chunk" | "tier">): MasteryChest[] {
    return (rewards[tier.name] ?? []).map((minimum, index) => {
        const key = `${chunk}:${tier.name}:${index}`;
        const taps =
            minimum === 4 ? Array<RewardTier>(CHEST_TAPS).fill(4) : rollChest(`mastery:${key}`, minimum);
        return {
            chunk,
            key,
            minimum,
            taps,
            decimals: minimum === 4 ? 750 : (CHEST_DECIMALS[taps.at(-1) ?? minimum] ?? 0),
        };
    });
}
export function pendingMasteryChests(
    points: ReadonlyMap<number, number>,
    claims: readonly MasteryClaim[],
): MasteryChest[] {
    const paid = new Set(claims.map((c) => c.key));
    const pending: MasteryChest[] = [];
    for (const [chunk, value] of points) {
        for (const tier of MASTERY_TIERS) {
            if (value < tier.points) break;
            for (const chest of chestsForGain({ chunk, tier })) if (!paid.has(chest.key)) pending.push(chest);
        }
    }
    return pending;
}
export function masteryChestBalance(
    points: ReadonlyMap<number, number>,
    claims: readonly MasteryClaim[],
): number {
    const paid = new Map<string, number>();
    for (const claim of claims) {
        const [chunk, name, index] = claim.key.split(":");
        const tier = MASTERY_TIERS.find((t) => t.name === name);
        if (
            tier &&
            (points.get(Number(chunk)) ?? 0) >= tier.points &&
            rewards[tier.name]?.[Number(index)] !== undefined &&
            claim.key === `${Number(chunk)}:${name}:${Number(index)}`
        )
            paid.set(claim.key, claim.decimals);
    }
    return [...paid.values()].reduce((a, b) => a + b, 0);
}
