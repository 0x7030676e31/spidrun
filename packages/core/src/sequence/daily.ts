import { fnv1a, mulberry32 } from "../util/rng";
import { makePrompts, type Prompt } from "./session";

const PROMPT_COUNT = 20;
const SHOWN_LENGTH = 10;
const ANSWER_LENGTH = 10;
const MIN_WINDOW_END = SHOWN_LENGTH + ANSWER_LENGTH;
const EARLY_WINDOW_CAP = 100;

/** The daily challenge: the same prompts all day for a given user. */
export function dailyChallengePrompts(dayKey: string, uid: string, referenceBest: number): Prompt[] {
    // The first half of your best, but early on the whole recited range (up to 100 digits) so the
    // window never shrinks as the best grows and stays wide enough for varied prompts.
    const early = Math.min(Math.max(referenceBest, MIN_WINDOW_END), EARLY_WINDOW_CAP);
    const windowEnd = Math.max(Math.floor(referenceBest / 2), early);
    const rng = mulberry32(fnv1a(`${dayKey}:${uid}`));

    return makePrompts({ from: 1, to: windowEnd }, SHOWN_LENGTH, ANSWER_LENGTH, PROMPT_COUNT, rng);
}
