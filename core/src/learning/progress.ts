import type { Run } from "../account/run";
import { TEACHES } from "../session/session";
import { covers, type Span, sizeOf } from "../util/span";
import { CHUNK, CHUNKS, chunkSpan, type Plan, type Plans, planFor, sectionsOf, spanOf } from "./plan";

/** Chunks between two checkpoints. */
export const CHECKPOINT_EVERY = 10;

/** Where the player is on the path. Worked out from the runs, like everything else. */
export interface Learning {
    /** Chunks learned, always counted from the first without a gap. */
    learned: number;
    /** Checkpoints passed. */
    checkpoints: number;
    /** Stretches past the learned chunks typed from memory without a slip or a Peek, in the modes that teach. */
    clean: readonly Span[];
    /** The furthest try at the perfect pass of the chunk being learned, in digits. */
    furthest: number;
}

export type NextUp =
    | { kind: "lesson"; chunk: number; section: number }
    | { kind: "pass"; chunk: number }
    | { kind: "checkpoint"; index: number };

function countFrom(first: number, known: ReadonlySet<number>): number {
    let next = first;

    while (known.has(next)) {
        next++;
    }

    return next - first;
}

export function learningOf(runs: readonly Run[]): Learning {
    const learned = countFrom(1, new Set(runs.flatMap((run) => run.learned)));
    const [from] = chunkSpan(learned + 1);
    const tries = runs.filter((run) => run.mode === "pass" && run.from === from);

    return {
        learned,
        checkpoints: countFrom(0, new Set(runs.flatMap((run) => run.checkpoints))),
        clean: runs
            .filter(({ mode }) => TEACHES.has(mode))
            .flatMap((run) => run.clean.filter(([, to]) => to >= from)),
        furthest: Math.max(0, ...tries.map((run) => run.to - run.from + 1)),
    };
}

/** What a section asks for, in order: each group, and after the first also everything up to it. */
export function stagesOf(groups: readonly Span[]): Span[] {
    const [start] = spanOf(groups);

    return groups.flatMap((group, i): Span[] => (i === 0 ? [group] : [group, [start, group[1]]]));
}

export function isClean(stage: Span, clean: readonly Span[]): boolean {
    return clean.some((span) => covers(span, stage));
}

/** How much of a section is done, from 0 to 1. Its stages count the same. */
export function sectionShare(groups: readonly Span[], clean: readonly Span[]): number {
    const stages = stagesOf(groups);

    return stages.filter((stage) => isClean(stage, clean)).length / stages.length;
}

/** The digits of learned chunks and of the sections done in the next one. */
export function digitsLearned({ learned, clean }: Learning, plans: Plans): number {
    const next = learned + 1;
    const done =
        next > CHUNKS
            ? []
            : sectionsOf(planFor(plans, next), next)
                  .map(spanOf)
                  .filter((section) => isClean(section, clean));

    return learned * CHUNK + done.reduce((sum, section) => sum + sizeOf(section), 0);
}

/** How much of a chunk's lessons is done, from 0 to 1. Sections count by their digits. */
export function chunkShare(plan: Plan, chunk: number, clean: readonly Span[]): number {
    const digits = sectionsOf(plan, chunk).map(
        (groups) => sectionShare(groups, clean) * sizeOf(spanOf(groups)),
    );

    return digits.reduce((sum, n) => sum + n, 0) / CHUNK;
}

export function checkpointDue({ learned, checkpoints }: Pick<Learning, "learned" | "checkpoints">): boolean {
    return learned >= (checkpoints + 1) * CHECKPOINT_EVERY;
}

/** When everything is learned the last checkpoint stays. */
export function nextUp(learning: Learning, plans: Plans): NextUp {
    if (checkpointDue(learning)) {
        return { kind: "checkpoint", index: learning.checkpoints };
    }

    if (learning.learned >= CHUNKS) {
        return { kind: "checkpoint", index: CHUNKS / CHECKPOINT_EVERY - 1 };
    }

    const chunk = learning.learned + 1;
    const section = sectionsOf(planFor(plans, chunk), chunk).findIndex(
        (groups) => !isClean(spanOf(groups), learning.clean),
    );

    return section < 0 ? { kind: "pass", chunk } : { kind: "lesson", chunk, section };
}
