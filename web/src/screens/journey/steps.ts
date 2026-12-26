import { type DayKey, roundStops, type Stop } from "@spidrun/core";

import { count } from "../../lib/format";

/** A stop on the path to the goal: so many digits in one ranked run. */
export interface Step {
    at: number;
    /** When a run first got there. */
    day: DayKey | null;
    /** Where the goal is, and where one was that has been reached. */
    flag: "goal" | "old" | null;
    isLarge: boolean;
}

interface Way {
    stops: readonly Stop[];
    goal: number;
    /** The goals reached before this one. */
    reached: readonly number[];
}

/** The first of these that fits a number says how far apart the larger stops are there. */
const LARGE: readonly (readonly [upTo: number, every: number])[] = [
    [500, 100],
    [10_000, 1000],
    [100_000, 10_000],
];

const isLandmark = (at: number): boolean => at % (LARGE.find(([upTo]) => at <= upTo)?.[1] ?? 1) === 0;

/** Every stop from the first digits to the goal. */
export function stepsTo({ stops, goal, reached }: Way): Step[] {
    const round = roundStops(goal);
    const flags = reached.filter((at) => at < goal);
    // Between two round numbers only the last one that isn't round has a place.
    const extra = [...flags, goal].filter((at, i, all) => {
        const next = round.find((to) => to >= at) ?? goal;

        return next !== at && !all.slice(i + 1).some((later) => later < next);
    });

    return [...new Set([...round, ...extra, goal])]
        .sort((a, b) => a - b)
        .map((at) => ({
            at,
            day: stops.find((stop) => stop.at >= at)?.day ?? null,
            flag: at === goal ? "goal" : flags.includes(at) ? "old" : null,
            isLarge: at === goal || flags.includes(at) || isLandmark(at),
        }));
}

/** How many of the stops so many digits reach. */
export const doneOf = (steps: readonly Step[], digits: number): number =>
    steps.filter(({ at }) => at <= digits).length;

/** The place in the list of the stop to get to next, or of the goal once it is reached. */
export const hereOf = (steps: readonly Step[], digits: number): number =>
    Math.min(doneOf(steps, digits), steps.length - 1);

/** How much of the way from the stop before is done, from 0 to 1. */
export function shareOf(steps: readonly Step[], digits: number): number {
    const here = hereOf(steps, digits);
    const [from, to] = [steps[here - 1]?.at ?? 0, steps[here]?.at ?? 0];

    return Math.min(1, (digits - from) / (to - from));
}

export const labelOf = (at: number): string => (at % 1000 === 0 ? `${at / 1000}K` : count(at));

/** The few stops around the player, and whether more come before the goal. */
export function nearOf(steps: readonly Step[], digits: number): { near: readonly Step[]; isCut: boolean } {
    const last = steps.length - 1;
    const start = Math.max(0, Math.min(hereOf(steps, digits) - 1, last - 3));

    return { near: steps.slice(start, Math.min(start + 3, last)), isCut: start + 3 < last };
}
