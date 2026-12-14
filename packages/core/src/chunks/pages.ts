import { CHUNK_SIZE, type DigitRange } from "./chunks";

export const CHUNKS_PER_PAGE = 10;
export const LAST_PAGE = 100;
export const LAST_CHUNK = LAST_PAGE * CHUNKS_PER_PAGE;
const DIGITS_PER_PAGE = CHUNKS_PER_PAGE * CHUNK_SIZE;

/** The first unfinished chunk in order, or null once the whole map is complete. */
export function learningFrontier(completed: ReadonlySet<number>): number | null {
    for (let chunk = 1; chunk <= LAST_CHUNK; chunk++) {
        if (!completed.has(chunk)) {
            return chunk;
        }
    }

    return null;
}

export function pageOfChunk(n: number): number {
    return Math.ceil(n / CHUNKS_PER_PAGE);
}

export function pageChunks(page: number): number[] {
    return Array.from({ length: CHUNKS_PER_PAGE }, (_, i) => (page - 1) * CHUNKS_PER_PAGE + i + 1);
}

export function pageDigitRange(page: number): DigitRange {
    return { from: (page - 1) * DIGITS_PER_PAGE + 1, to: page * DIGITS_PER_PAGE };
}

/** Pages 1 to this one are open: the page of the all-time ranked best or of the frontier chunk, whichever is later. */
export function lastUnlockedPage(best: number, frontier: number): number {
    const byBest = Math.ceil(Math.max(best, 1) / DIGITS_PER_PAGE);

    return Math.min(LAST_PAGE, Math.max(1, byBest, pageOfChunk(frontier)));
}

/** The ranked result that opens the page after `lastUnlocked`. */
export function unlockDigitsFor(lastUnlocked: number): number {
    return lastUnlocked * DIGITS_PER_PAGE + 1;
}
