import type { Doubles } from "../rewards/boosters";
import type { Mode } from "../session/session";
import { type Span, sizeOfAll } from "../util/span";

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

export const digitXp = (mode: Mode): number => XP_PER_DIGIT[mode];

interface Extras {
    /** How many digits pay the extra XP of a finished section. */
    bonus?: number;
    boosts?: readonly Doubles[];
}

/** Hundredths of XP. Only whole ones are shown. */
export function paid(mode: Mode, digits: number, { bonus = 0, boosts = [] }: Extras = {}): number {
    return (boosts.includes("xp") ? 2 : 1) * (XP_PER_DIGIT[mode] * digits + SECTION_BONUS * bonus);
}

/** Digits from memory for one coin. */
export const COIN_EVERY = 20;
/** Places in pi that can pay on one day. */
export const COIN_DIGITS = 1000;

/**
 * Whole coins for the digits of a session. Every place in pi pays once a day, so typing the same ones over again
 * brings nothing. `today` is everything that was typed from memory earlier that day.
 */
export function digitCoins(
    today: readonly Span[],
    earned: readonly Span[],
    boosts: readonly Doubles[] = [],
): number {
    const upTo = (spans: readonly Span[]): number =>
        Math.floor(Math.min(COIN_DIGITS, sizeOfAll(spans)) / COIN_EVERY);

    return (boosts.includes("coin") ? 2 : 1) * (upTo([...today, ...earned]) - upTo(today));
}
