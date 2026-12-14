import { fnv1a, mulberry32 } from "../util/rng";
import { makePrompts, type Prompt } from "./session";

const PROMPT_COUNT = 20;
const SHOWN_LENGTH = 10;
const ANSWER_LENGTH = 10;
const MIN_WINDOW_END = SHOWN_LENGTH + ANSWER_LENGTH;
const EARLY_WINDOW_CAP = 100;

/** The last digit today's challenge can ask about. */
export function challengeWindow(referenceBest: number): number {
    // The first half of your best, but early on the whole recited range (up to 100 digits) so the
    // window never shrinks as the best grows and stays wide enough for varied prompts.
    const early = Math.min(Math.max(referenceBest, MIN_WINDOW_END), EARLY_WINDOW_CAP);

    return Math.max(Math.floor(referenceBest / 2), early);
}

export function dailyChallengePrompts(dayKey: string, uid: string, referenceBest: number): Prompt[] {
    const windowEnd = challengeWindow(referenceBest);
    const rng = mulberry32(fnv1a(`${dayKey}:${uid}`));

    // Shorten both halves for early players so they get varied prompts within the same window.
    const shortBy = Math.max(0, Math.ceil((MIN_WINDOW_END + PROMPT_COUNT - 1 - windowEnd) / 2));
    const reduction = Math.min(5, shortBy);

    return makePrompts(
        { from: 1, to: windowEnd },
        SHOWN_LENGTH - reduction,
        ANSWER_LENGTH - reduction,
        PROMPT_COUNT,
        rng,
        true,
    );
}
