import type { Session } from "@spidrun/core";

/** What a run without a slip lights up. Every step has a color of its own in RunScreen.module.scss. */
const STEPS = [
    { inRow: 25, trail: 5 },
    { inRow: 50, trail: 8 },
    { inRow: 100, trail: 11 },
    { inRow: 250, trail: 14 },
    { inRow: 500, trail: 17 },
    { inRow: 1000, trail: 20 },
] as const;

export interface Light {
    /** From 1, and 0 while there is none. */
    step: number;
    /** Digits in a row it takes. */
    inRow: number;
    /** How many of the last digits are lit. Never more than a line, since older lines are one text each. */
    trail: number;
}

export function lightOf({ reached, slips, from }: Pick<Session, "reached" | "slips" | "from">): Light {
    const inRow = reached - (slips.at(-1) ?? from) + 1;
    const step = STEPS.filter((one) => inRow >= one.inRow).length;

    return { step, inRow: 0, trail: 0, ...STEPS[step - 1] };
}
