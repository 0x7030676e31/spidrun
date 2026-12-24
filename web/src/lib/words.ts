import {
    type Activity,
    type ChunkRecall,
    chunkSpan,
    type DayKey,
    daysBetween,
    LEAST_GOAL,
    lessonPlace,
    type NextUp,
    type Plans,
    planFor,
    type Run,
    type Session,
    type Span,
    type Step,
    sectionsOf,
    sizeOf,
    spanOf,
    stepOf,
} from "@spidrun/core";

import { count } from "./format";

export function digitsOf([from, to]: Span): string {
    return `Digits ${count(from)}–${count(to)}`;
}

/** What a day asks for, and why it is that much once it follows the player's runs. */
export const goalWords = (goal: number): string =>
    goal > LEAST_GOAL ? `Reach ${count(goal)} digits, half your best,` : `Reach ${count(goal)} digits`;

export const chunkCount = (many: number): string => `${count(many)} ${many === 1 ? "chunk" : "chunks"}`;

const same = (a: Span, step: Pick<Step, "from" | "to">): boolean => a[0] === step.from && a[1] === step.to;

/** What a stage asks for: "Group 2", "Groups 1–3" or "Whole section". */
export function stageName(step: Pick<Step, "from" | "to">, groups: readonly Span[]): string {
    const one = groups.findIndex((group) => same(group, step));

    if (one >= 0) {
        return groups.length === 1 ? "The group" : `Group ${one + 1}`;
    }

    const last = groups.findIndex(([, to]) => to === step.to);

    return last === groups.length - 1 ? "Whole section" : `Groups 1–${last + 1}`;
}

function inFull(step: Pick<Step, "from" | "to">, groups: readonly Span[]): string {
    const name = stageName(step, groups);

    return name === "Whole section"
        ? groups.length === 2
            ? "Both groups"
            : `All ${groups.length} groups`
        : name;
}

/** Slips in a row at one digit before help is offered. */
const STUCK = 2;

/** The line above the keypad: what to do now. */
export function lessonAsk(session: Session): string {
    const groups = session.groups ?? [];
    const { kind } = stepOf(session);
    const before = session.tries.at(-1);

    if (kind === "copy") {
        return session.from === groups[0]?.[0] || !session.lesson
            ? "Copy it, or hide it"
            : "A new group. Copy it, or hide it";
    }

    if (kind === "warmup") {
        return "First, one from before";
    }

    if (session.hint) {
        return "With a start this time";
    }

    if (before && same([before.from, before.to], session)) {
        return before.slips.length > 0
            ? "One slip. Once more"
            : before.aided.length > 0
              ? "Once more, without help"
              : "Once more";
    }

    const next = session.reached + 1;

    if (session.aided.length === 0 && session.missed.filter((pos) => pos === next).length >= STUCK) {
        return "Stuck? The eye shows it";
    }

    if (kind === "weakest") {
        return `${stageName(session, groups)} on its own`;
    }

    if (kind === "again") {
        return `${inFull(session, groups)} once more`;
    }

    return groups.some((group) => same(group, session))
        ? "Now from memory"
        : `${inFull(session, groups)} from memory`;
}

/** Where the lesson is and what comes after. */
export function lessonLine(session: Session): string {
    const groups = session.groups ?? [];
    const { stage, stages, next } = lessonPlace(session);
    const place = stage === 0 ? "Warm-up" : `Stage ${stage} of ${stages}`;

    if (next === null) {
        return `${place}, the last one`;
    }

    const then =
        stepOf(session).kind === "copy"
            ? "from memory"
            : next.kind === "copy"
              ? `new group ${groups.findIndex((group) => same(group, next)) + 1}`
              : next.kind === "weakest"
                ? "your weakest group"
                : stageName(next, groups).toLowerCase();

    return `${place}, next: ${then}`;
}

/** "+62 XP", or nothing when it rounds to none. */
export function xpOf(run: Run): string {
    const xp = Math.round(run.xp / 100);

    return xp > 0 ? `+${count(xp)} XP` : "";
}

export interface NextStep {
    title: string;
    text: string;
    label: "Start" | "Continue";
    activity: Activity;
}

/** The one thing to do next, in words. */
export function nextStep(next: NextUp, plans: Plans): NextStep {
    if (next.kind === "checkpoint") {
        return {
            title: "Checkpoint",
            text: "A review of the last 1,000 digits",
            label: "Start",
            activity: { mode: "checkpoint", index: next.index },
        };
    }

    const { chunk } = next;
    const title = `Chunk ${count(chunk)}`;

    if (next.kind === "pass") {
        return { title, text: "Perfect pass, 100 digits", label: "Start", activity: { mode: "pass", chunk } };
    }

    const sections = sectionsOf(planFor(plans, chunk), chunk);

    return {
        title,
        text: `Section ${next.section + 1} of ${sections.length}`,
        label: next.section > 0 ? "Continue" : "Start",
        activity: { mode: "learn", chunk, section: next.section },
    };
}

/** The very first lesson, for someone who hasn't typed anything yet. */
export function firstStep(plans: Plans): Pick<NextStep, "title" | "text"> {
    const [first = []] = sectionsOf(planFor(plans, 1), 1);

    return {
        title: `Your first ${sizeOf(spanOf(first))} digits`,
        text: first.every((group) => sizeOf(group) === 5) ? "Five at a time" : "A few at a time",
    };
}

export function chunkDigits(chunk: number): string {
    return digitsOf(chunkSpan(chunk));
}

/** Why a chunk could use a review. */
export function whyReview({ weak, last }: ChunkRecall, today: DayKey): string {
    if (weak) {
        return `You ${weak.peeked ? "peeked" : "slipped"} at digit ${count(weak.position)}`;
    }

    const days = daysBetween(last, today);

    return days < 1 ? "Typed today" : days === 1 ? "Typed yesterday" : `Not typed for ${days} days`;
}

/** "tomorrow" or "in 7 days". */
export function whenOf(day: DayKey, today: DayKey): string {
    const days = daysBetween(today, day);

    return days <= 1 ? "tomorrow" : `in ${days} days`;
}

/** "2, 5 and 9". */
export function listOf(numbers: readonly number[]): string {
    const all = numbers.map(count);
    const last = all.pop() ?? "";

    return all.length > 0 ? `${all.join(", ")} and ${last}` : last;
}
