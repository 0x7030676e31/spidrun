import { isNewBest } from "./personalBest";
import type { MilestoneTier, RunRecord } from "./types";

const TIERS_ASCENDING: MilestoneTier[] = [20, 100, 500, 1000];

/** What a finished ranked run earned, in the order the results reveal it. */
export interface RankedGrade {
    digits: number;
    /** Milestone tiers the count passes on its way up, lowest first. */
    tiers: MilestoneTier[];
    target: { value: number; reached: boolean; byThisRun: boolean };
    best: { before: number; newBest: boolean };
    goal: { value: number; reached: boolean } | null;
}

export interface RankedGradeContext {
    /** Whether today was already done before this run. */
    doneBefore: boolean;
    pbBefore: RunRecord | null;
    goal: number | null;
}

export function tiersPassed(digits: number): MilestoneTier[] {
    return TIERS_ASCENDING.filter((tier) => tier <= digits);
}

export function gradeRanked(record: RunRecord, ctx: RankedGradeContext): RankedGrade {
    // The same target rule the day summary uses.
    const target = Math.max(1, record.threshold ?? 1);
    const reached = record.digits >= target;

    return {
        digits: record.digits,
        tiers: tiersPassed(record.digits),
        target: { value: target, reached, byThisRun: reached && !ctx.doneBefore },
        best: { before: ctx.pbBefore?.digits ?? 0, newBest: isNewBest(record, ctx.pbBefore) },
        goal: ctx.goal === null ? null : { value: ctx.goal, reached: record.digits >= ctx.goal },
    };
}
