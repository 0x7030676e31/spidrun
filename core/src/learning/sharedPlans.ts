import type { Plan, Plans } from "./plan";

/** One device's groups, next to what it last saw of the account's. */
export interface SharedPlans {
    plans: Plans;
    /** The account's groups when this device last read or sent them. */
    known: Plans;
    /** The account's groups for chunks changed both here and on another device. The player picks one. */
    clashes: Plans;
}

export const NO_PLANS: SharedPlans = { plans: {}, known: {}, clashes: {} };

/** Takes in the account's groups. What only one side changed is kept; a chunk changed on both stays as it is here. */
export function meetPlans(mine: SharedPlans, theirs: Plans): SharedPlans {
    const plans: Record<number, Plan> = {};
    const clashes: Record<number, Plan> = {};

    for (const chunk of chunksIn(mine.plans, theirs)) {
        const here = mine.plans[chunk];
        const there = theirs[chunk];
        const before = mine.known[chunk];
        const open = chunk in mine.clashes;
        const changedHere = open || !same(here, before);
        const changedThere = open || !same(there, before);
        const plan = changedHere ? here : there;

        if (plan) {
            plans[chunk] = plan;
        }

        if (changedHere && changedThere && there && !same(here, there)) {
            clashes[chunk] = there;
        }
    }

    return { plans, known: theirs, clashes };
}

/** The player's groups for a chunk, which also settles a clash there. */
export function settlePlans(mine: SharedPlans, chunk: number, plans: Plans): SharedPlans {
    const { [chunk]: _, ...clashes } = mine.clashes;

    return { ...mine, plans, clashes };
}

/** What the account should hold, or null when it does already. A chunk with a clash stays as the account has it. */
export function plansToSend({ plans, known, clashes }: SharedPlans): Plans | null {
    const next = { ...plans, ...clashes };

    return chunksIn(next, known).every((chunk) => same(next[chunk], known[chunk])) ? null : next;
}

function chunksIn(...all: Plans[]): number[] {
    return [...new Set(all.flatMap((plans) => Object.keys(plans).map(Number)))];
}

function same(a: Plan | undefined, b: Plan | undefined): boolean {
    return JSON.stringify(a) === JSON.stringify(b);
}
