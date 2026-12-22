import { CHUNK, CHUNKS, chunkSpan } from "../learning/plan";
import type { Recall } from "../learning/recall";
import { type Span, sizeOf } from "../util/span";
import type { Session, SessionSetup, Step, Try } from "./session";

type Setup = Omit<SessionSetup, "id">;

/** Digits a prompt asks for, and as many come before them. */
export const PROMPT = 10;
/** Short ones after the whole chunk in a review. */
const SHORT = 3;
/** How often a prompt goes to a weak place, when there is one. */
const WEAK_SHARE = 0.4;
/** Places to go over again at most. */
const RETRIES = 5;

const prompt = (from: number): Step => ({ kind: "type", from, to: from + PROMPT - 1 });
const pick = (random: () => number, [low, high]: Span): number =>
    low + Math.floor(random() * (high - low + 1));
const within = (at: number, [low, high]: Span): number => Math.min(high, Math.max(low, at));
/** A start a few digits before a place, so it isn't the first thing asked. */
const before = (position: number, random: () => number): number => position - pick(random, [3, 6]);

/** Where a prompt from the digits after `after` up to `to` can start, or null when there isn't room for one. */
export function promptRoom(after: number, to: number): Span | null {
    const low = Math.max(PROMPT + 1, after + 1);
    const high = to - PROMPT + 1;

    return low <= high ? [low, high] : null;
}

/**
 * Asks `next` for a start until it is clear of the `used` ones. When there is no room left, one that isn't the same as
 * the last will do.
 */
function clearOf(used: readonly number[], room: Span, next: () => number): number {
    for (const apart of [PROMPT, 1]) {
        for (let tries = 0; tries < 40; tries++) {
            const at = next();

            if (used.every((other) => Math.abs(other - at) >= apart)) {
                return at;
            }
        }
    }

    const at = next();

    return at !== used.at(-1) || sizeOf(room) === 1 ? at : at < room[1] ? at + 1 : at - 1;
}

export interface SequenceAbout {
    /** Asks for digits after this one, up to `to`. */
    after: number;
    to: number;
    count: number;
    /** Weak places come up more. */
    weak: boolean;
}

/** Ten digits shown and the next ten asked for, again and again. */
export function sequenceSetup({
    after,
    to,
    count,
    weak,
    recall,
    random,
}: SequenceAbout & { recall: Recall; random: () => number }): Setup {
    const room = promptRoom(after, to);

    if (!room) {
        throw new RangeError(`no room for ten digits after ten others between ${after} and ${to}`);
    }

    const places = weak
        ? recall.weak.filter(({ position }) => position >= room[0] && position <= room[1] + PROMPT - 1)
        : [];
    const starts: number[] = [];

    const next = (): number => {
        const place = random() < WEAK_SHARE ? places[Math.floor(random() * places.length)] : undefined;

        return place ? within(before(place.position, random), room) : pick(random, room);
    };

    for (let i = 0; i < count; i++) {
        starts.push(clearOf(starts, room, next));
    }

    return {
        mode: "sequence",
        lives: null,
        steps: starts.map(prompt),
        sequence: { after, to, count, weak },
    };
}

/** One whole chunk, then short ones from the others that need it most. */
export function reviewSetup({
    chunk,
    recall,
    random,
}: {
    chunk: number;
    recall: Recall;
    random: () => number;
}): Setup {
    const [from, to] = chunkSpan(chunk);
    const others = reviewOthers(chunk, recall);
    const starts: number[] = [];

    for (let i = 0; i < SHORT; i++) {
        const other = others[i % others.length] ?? chunk;
        const [first, last] = chunkSpan(other);
        const room: Span = [Math.max(first, PROMPT + 1), last - PROMPT + 1];
        const weak = recall.chunks.find((one) => one.chunk === other)?.weak;
        const isFirst = i < others.length;

        starts.push(
            weak && isFirst
                ? within(before(weak.position, random), room)
                : clearOf(starts, room, () => pick(random, room)),
        );
    }

    return { mode: "review", lives: null, steps: [{ kind: "type", from, to }, ...starts.map(prompt)] };
}

/** The chunks a review takes its short ones from. The same chunk when it's the only one learned. */
export function reviewOthers(chunk: number, recall: Recall): number[] {
    const others = recall.chunks.filter((one) => one.chunk !== chunk).slice(0, SHORT);

    return others.length > 0 ? others.map((one) => one.chunk) : [chunk];
}

/** Places a short one can ask for: ten digits have to come before it. */
export function retryable(positions: readonly number[]): number[] {
    return [...new Set(positions)].filter((position) => position > PROMPT).sort((a, b) => a - b);
}

/** The places that went wrong in a review, once more. */
export function retrySetup(positions: readonly number[]): Setup {
    const starts: number[] = [];

    for (const position of retryable(positions)) {
        const last = starts.at(-1);

        if (last === undefined || position >= last + PROMPT) {
            starts.push(within(position - 4, [PROMPT + 1, CHUNKS * CHUNK - PROMPT + 1]));
        }
    }

    return { mode: "review", lives: null, steps: starts.slice(0, RETRIES).map(prompt) };
}

/** Whether what is being typed is one of the short ones, with ten digits shown before it. */
export function isPrompt({ mode, from, to }: Pick<Session, "mode" | "from" | "to">): boolean {
    return mode === "sequence" || (mode === "review" && to === from + PROMPT - 1);
}

/** The whole prompt was right the first time, without a Peek. */
export function rightFirst({ from, to, slips, aided }: Try): boolean {
    return to - from + 1 === PROMPT && slips.length === 0 && aided.length === 0;
}
