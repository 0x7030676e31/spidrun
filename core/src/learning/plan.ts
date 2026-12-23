import type { PiDigits } from "../pi/digits";
import type { Span } from "../util/span";

export const CHUNK = 100;
/** All the chunks there are digits for. */
export const CHUNKS = 1000;

/** How a chunk is cut up: its sections, each a list of group sizes. They add up to 100. */
export type Plan = readonly (readonly number[])[];

/** The chunks whose groups were changed. The others follow the nearest one before them. */
export type Plans = Readonly<Record<number, Plan>>;

export const DEFAULT_PLAN: Plan = Array.from({ length: 4 }, () => [5, 5, 5, 5, 5]);

export type PlanProblem = { at: number } & (
    | { problem: "character"; character: string }
    | { problem: "digit"; position: number; expected: number }
    | { problem: "missing"; digits: number }
    | { problem: "extra" }
);

export function chunkOf(position: number): number {
    return Math.ceil(position / CHUNK);
}

export function chunkSpan(chunk: number): Span {
    return [(chunk - 1) * CHUNK + 1, chunk * CHUNK];
}

/** Every section of a chunk as the spans of its groups. */
export function sectionsOf(plan: Plan, chunk: number): Span[][] {
    let next = chunkSpan(chunk)[0];

    return plan.map((sizes) =>
        sizes.map((size): Span => {
            const from = next;
            next += size;

            return [from, next - 1];
        }),
    );
}

/** The whole section, from the first digit of its first group to the last of its last. */
export function spanOf(groups: readonly Span[]): Span {
    const first = groups[0];
    const last = groups.at(-1);

    if (!first || !last) {
        throw new RangeError("a section needs at least one group");
    }

    return [first[0], last[1]];
}

export function planFor(plans: Plans, chunk: number): Plan {
    for (let n = chunk; n > 0; n--) {
        const plan = plans[n];

        if (plan) {
            return plan;
        }
    }

    return DEFAULT_PLAN;
}

/** `learned` is how many chunks are learned. Changing one of those keeps the groups of the chunk after it as they are. */
export function changePlan(plans: Plans, chunk: number, plan: Plan, learned: number): Plans {
    const next = chunk + 1;

    return chunk <= learned
        ? { ...plans, [chunk]: plan, [next]: planFor(plans, next) }
        : { ...plans, [chunk]: plan };
}

/** The chunk's digits with a space between groups and a line for each section. */
export function planText(plan: Plan, chunk: number, pi: PiDigits): string {
    return sectionsOf(plan, chunk)
        .map((groups) => groups.map(([from, to]) => pi.slice(from, to)).join(" "))
        .join("\n");
}

/** Reads groups back from text, or says what is wrong first and at which character. Pi is never corrected silently. */
export function readPlan(text: string, chunk: number, pi: PiDigits): { plan: Plan } | PlanProblem {
    const [from] = chunkSpan(chunk);
    let digits = 0;

    for (const [at, character] of [...text].entries()) {
        if (/\s/.test(character)) {
            continue;
        }

        if (!/^\d$/.test(character)) {
            return { at, problem: "character", character };
        }

        if (digits === CHUNK) {
            return { at, problem: "extra" };
        }

        const position = from + digits;
        const expected = pi.at(position);

        if (Number(character) !== expected) {
            return { at, problem: "digit", position, expected };
        }

        digits++;
    }

    if (digits < CHUNK) {
        return { at: text.length, problem: "missing", digits: CHUNK - digits };
    }

    const plan = text
        .split("\n")
        .map((line) => line.split(/\s+/).filter(Boolean))
        .filter((groups) => groups.length > 0)
        .map((groups) => groups.map((group) => group.length));

    return { plan };
}
