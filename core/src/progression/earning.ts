import type { Doubles } from "../rewards/boosters";
import type { Mode } from "../session/session";

/**
 * XP for one digit in hundredths, so 1.25 stays exact however a session is cut up. Medals are worked out from these
 * too, so a lower one would take some back.
 */
const XP_PER_DIGIT: Record<Mode, number> = {
    learn: 100,
    pass: 100,
    checkpoint: 100,
    practice: 100,
    place: 100,
    review: 120,
    sequence: 120,
    ranked: 125,
    mercy: 150,
};
/** XP for each digit of a section when it's finished, in hundredths. */
const SECTION_BONUS = 100;
/** One coin for a hundred digits, in hundredths of a coin. */
const COINS_PER_DIGIT = 1;

/** Hundredths of XP and of coins. Only whole ones are shown or spent. */
export interface Pay {
    xp: number;
    coins: number;
}

export const digitXp = (mode: Mode): number => XP_PER_DIGIT[mode];

interface Extras {
    /** How many digits pay the extra XP of a finished section. */
    bonus?: number;
    boosts?: readonly Doubles[];
}

export function paid(mode: Mode, digits: number, { bonus = 0, boosts = [] }: Extras = {}): Pay {
    const times = (kind: Doubles): number => (boosts.includes(kind) ? 2 : 1);

    return {
        xp: times("xp") * (XP_PER_DIGIT[mode] * digits + SECTION_BONUS * bonus),
        coins: times("coin") * COINS_PER_DIGIT * digits,
    };
}
