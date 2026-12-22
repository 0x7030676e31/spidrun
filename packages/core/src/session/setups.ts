import { chunkOf, chunkSpan, type Plans, planFor, sectionsOf, spanOf } from "../learning/plan";
import { CHECKPOINT_EVERY, isClean, type Learning, stagesOf } from "../learning/progress";
import type { Recall } from "../learning/recall";
import type { Span } from "../util/span";
import { retrySetup, reviewSetup, type SequenceAbout, sequenceSetup } from "./drills";
import type { SessionSetup, Step } from "./session";

type Setup = Omit<SessionSetup, "id">;

const LIVES = 3;
/** Digits asked from each chunk in a checkpoint. */
const LINE = 25;

export function rankedSetup(): Setup {
    return { mode: "ranked", lives: LIVES, steps: [{ kind: "type", from: 1, to: null }] };
}

export function mercySetup(): Setup {
    return { mode: "mercy", lives: 1, drains: true, steps: [{ kind: "type", from: 1, to: null }] };
}

export function passSetup(chunk: number, groups: readonly Span[]): Setup {
    const [from, to] = chunkSpan(chunk);

    return { mode: "pass", lives: 1, groups, steps: [{ kind: "type", from, to }] };
}

export function practiceSetup(chunk: number, groups: readonly Span[]): Setup {
    const [from, to] = chunkSpan(chunk);

    return { mode: "practice", lives: null, groups, steps: [{ kind: "type", from, to }] };
}

/** From the digit after `after` for as long as the player likes. */
export function freeSetup({ after, aim }: { after: number; aim: number | null }): Setup {
    if (aim !== null && aim <= after) {
        throw new RangeError(`digit ${aim} can't be reached from ${after}`);
    }

    return {
        mode: "practice",
        lives: null,
        steps: [{ kind: "type", from: after + 1, to: null }],
        ...(aim === null ? {} : { aim }),
    };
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

/** The group that broke a perfect pass: seen, from memory, and then together with a neighbor. */
export function mendSetup(position: number, all: readonly Span[]): Setup {
    const at = all.findIndex(([from, to]) => position >= from && position <= to);
    const group = all[at];

    if (!group) {
        throw new RangeError(`digit ${position} is in none of the groups`);
    }

    const before = all[at - 1];
    const after = all[at + 1];
    const pair = before ? [before, group] : after ? [group, after] : [group];
    const steps: Step[] = [
        { kind: "copy", from: group[0], to: group[1] },
        { kind: "stage", from: group[0], to: group[1] },
    ];

    if (pair.length > 1) {
        const [from, to] = spanOf(pair);
        steps.push({ kind: "stage", from, to });
    }

    return { mode: "learn", lives: null, groups: pair, steps };
}

/** What the player chose to do. */
export type Activity =
    | { mode: "ranked" | "mercy" | "place" }
    | { mode: "pass" | "practice"; chunk: number }
    | { mode: "free"; after: number; aim: number | null }
    | ({ mode: "sequence" } & SequenceAbout)
    | { mode: "review"; chunk: number }
    | { mode: "retry"; positions: readonly number[] }
    | { mode: "learn"; chunk: number; section: number }
    | { mode: "mend"; position: number }
    | { mode: "checkpoint"; index: number };

export const groupsOf = (plans: Plans, chunk: number): Span[] =>
    sectionsOf(planFor(plans, chunk), chunk).flat();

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
    {
        learning,
        recall,
        plans,
        random,
    }: { learning: Learning; recall: Recall; plans: Plans; random: () => number },
): Setup {
    switch (activity.mode) {
        case "ranked":
            return rankedSetup();
        case "mercy":
            return mercySetup();
        case "place":
            return placeSetup();
        case "pass":
            return passSetup(activity.chunk, groupsOf(plans, activity.chunk));
        case "practice":
            return practiceSetup(activity.chunk, groupsOf(plans, activity.chunk));
        case "free":
            return freeSetup(activity);
        case "sequence":
            return sequenceSetup({ ...activity, recall, random });
        case "review":
            return reviewSetup({ ...activity, recall, random });
        case "retry":
            return retrySetup(activity.positions);
        case "mend":
            return mendSetup(activity.position, groupsOf(plans, chunkOf(activity.position)));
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
