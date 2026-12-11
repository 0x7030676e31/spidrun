import type { MilestoneTier } from "./types";

const TIERS: MilestoneTier[] = [1000, 500, 100, 20];

/** The highest milestone tier that divides `count`, or null if none does. */
export function milestoneTier(count: number): MilestoneTier | null {
    if (count <= 0) {
        return null;
    }

    return TIERS.find((tier) => count % tier === 0) ?? null;
}
