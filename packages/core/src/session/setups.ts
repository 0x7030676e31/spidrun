import { chunkSpan, type Plans, planFor, sectionsOf } from "../learning/plan";
import { CHECKPOINT_EVERY, isClean, type Learning, stagesOf } from "../learning/progress";
import type { Span } from "../util/span";
import type { SessionSetup, Step } from "./session";

type Setup = Omit<SessionSetup, "id">;

const LIVES = 3;
/** Digits asked from each chunk in a checkpoint. */
const LINE = 25;

export function rankedSetup(): Setup {
    return { mode: "ranked", lives: LIVES, steps: [{ kind: "type", from: 1, to: null }] };
}

export function passSetup(chunk: number): Setup {
    const [from, to] = chunkSpan(chunk);

    return { mode: "pass", lives: 1, steps: [{ kind: "type", from, to }] };
}

export function practiceSetup(chunk: number, groups: readonly Span[]): Setup {
    const [from, to] = chunkSpan(chunk);

    return { mode: "practice", lives: null, groups, steps: [{ kind: "type", from, to }] };
}

/** From the first digit for as long as the player knows them. */
export function placeSetup(): Setup {
    return { mode: "place", lives: LIVES, refill: LIVES, steps: [{ kind: "type", from: 1, to: null }] };
}

/** One line from each chunk since the last checkpoint, in mixed order. `random` gives numbers from 0 up to 1. */
export function checkpointSetup(index: number, random: () => number): Setup {
    const steps = Array.from({ length: CHECKPOINT_EVERY }, (_, i): Step => {
        const [start] = chunkSpan(index * CHECKPOINT_EVERY + i + 1);
        const from = start + LINE * Math.floor(random() * 4);

        return { kind: "type", from, to: from + LINE - 1 };
    });

    for (let i = steps.length - 1; i > 0; i--) {
        const other = Math.floor(random() * (i + 1));
        const [a, b] = [steps[i] as Step, steps[other] as Step];
        steps[i] = b;
        steps[other] = a;
    }

    return { mode: "checkpoint", lives: LIVES, steps };
}

export interface LessonAbout {
    chunk: number;
    section: number;
    groups: readonly Span[];
    /** The group learned just before this section, for one try at the start. */
    before: Span | null;
    /** What was typed cleanly already; stages inside it aren't asked for again. */
    clean: readonly Span[];
}

export function lessonSetup({ chunk, section, groups, before, clean }: LessonAbout): Setup {
    const stages = stagesOf(groups);
    const whole = stages.at(-1);

    if (!whole) {
        throw new RangeError("a lesson needs a group");
    }

    const isGroup = (stage: Span): boolean =>
        groups.some(([from, to]) => from === stage[0] && to === stage[1]);
    const asked = stages
        .filter((stage) => !isClean(stage, clean))
        .flatMap(([from, to]): Step[] => [
            ...(isGroup([from, to]) ? [{ kind: "copy", from, to } as const] : []),
            { kind: "stage", from, to },
        ]);
    const untouched = stages.every((stage) => !isClean(stage, clean));
    const again: Step = { kind: "again", from: whole[0], to: whole[1] };

    return {
        mode: "learn",
        lives: null,
        groups,
        lesson: { chunk, section },
        steps: [
            ...(before && untouched ? [{ kind: "warmup", from: before[0], to: before[1] } as const] : []),
            ...asked,
            ...(groups.length > 1 ? [{ ...again, kind: "weakest" } as const] : []),
            again,
        ],
    };
}

/** What the player chose to do. */
export type Activity =
    | { mode: "ranked" | "place" }
    | { mode: "pass" | "practice"; chunk: number }
    | { mode: "learn"; chunk: number; section: number }
    | { mode: "checkpoint"; index: number };

/** The group just before a section, wherever it is; null before the first digit. */
function groupBefore(plans: Plans, chunk: number, section: number): Span | null {
    const [at, sections] =
        section > 0
            ? [section - 1, sectionsOf(planFor(plans, chunk), chunk)]
            : [-1, chunk > 1 ? sectionsOf(planFor(plans, chunk - 1), chunk - 1) : []];

    return sections.at(at)?.at(-1) ?? null;
}

/** The session for an activity, from what the player knows and how they group digits. */
export function setupFor(
    activity: Activity,
    { learning, plans, random }: { learning: Learning; plans: Plans; random: () => number },
): Setup {
    switch (activity.mode) {
        case "ranked":
            return rankedSetup();
        case "place":
            return placeSetup();
        case "pass":
            return passSetup(activity.chunk);
        case "practice":
            return practiceSetup(
                activity.chunk,
                sectionsOf(planFor(plans, activity.chunk), activity.chunk).flat(),
            );
        case "checkpoint":
            return checkpointSetup(activity.index, random);
        case "learn": {
            const { chunk, section } = activity;
            const groups = sectionsOf(planFor(plans, chunk), chunk)[section];

            if (!groups) {
                throw new RangeError(`chunk ${chunk} has no section ${section}`);
            }

            return lessonSetup({
                chunk,
                section,
                groups,
                before: groupBefore(plans, chunk, section),
                clean: learning.clean,
            });
        }
    }
}
