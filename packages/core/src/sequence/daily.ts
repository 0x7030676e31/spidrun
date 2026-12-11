import { fnv1a, mulberry32 } from "../util/rng";
import { makePrompts, type Prompt } from "./session";

const PROMPT_COUNT = 20;
const SHOWN_LENGTH = 10;
const ANSWER_LENGTH = 10;
const MIN_BEST_FOR_WINDOW = 40;
const NEW_USER_WINDOW_END = 100;

/** The daily challenge: the same prompts all day for a given user. */
export function dailyChallengePrompts(dayKey: string, uid: string, referenceBest: number): Prompt[] {
    const windowEnd =
        referenceBest < MIN_BEST_FOR_WINDOW ? NEW_USER_WINDOW_END : Math.floor(referenceBest / 2);
    const rng = mulberry32(fnv1a(`${dayKey}:${uid}`));

    return makePrompts({ from: 1, to: windowEnd }, SHOWN_LENGTH, ANSWER_LENGTH, PROMPT_COUNT, rng);
}
