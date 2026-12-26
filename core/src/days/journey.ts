import type { Run } from "../account/run";
import type { DayKey } from "../util/day";

/** A day on which the best ranked run went further than ever before, and how far that was. */
export interface Stop {
    day: DayKey;
    at: number;
}

/** The way to the best ranked run of today, the first day first. */
export function stopsOf(runs: readonly Run[]): Stop[] {
    const stops: Stop[] = [];
    const ranked = runs.filter(({ mode, to }) => mode === "ranked" && to > 0).sort((a, b) => a.at - b.at);

    for (const { day, to } of ranked) {
        const last = stops.at(-1);

        if (last && to <= last.at) {
            continue;
        }

        if (last?.day === day) {
            stops.pop();
        }

        stops.push({ day, at: to });
    }

    return stops;
}

/** Up to each of these the next stop is so many digits further: the first ones are close, so there is always one near. */
const STEPS: readonly (readonly [upTo: number, step: number])[] = [
    [100, 25],
    [500, 50],
    [1000, 100],
    [5000, 250],
    [10_000, 500],
    [50_000, 2500],
    [100_000, 5000],
];
const FIRST_STOP = 10;

/** The round numbers on the way to so many digits, that one included if it is round. */
export function roundStops(upTo: number): number[] {
    const stops = [FIRST_STOP];
    let at = 0;

    for (const [end, step] of STEPS) {
        while (at < end) {
            at += step;
            stops.push(at);
        }
    }

    return stops.filter((stop) => stop <= upTo);
}

/** What is left of a round number has to be worth setting out for. */
const WELL_AHEAD = 1.15;
const ROUND = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5];

/** What to go for after a goal: the next round number that is well ahead of the best run. */
export function nextGoal(best: number, most: number): number {
    for (let size = 100; size < most; size *= 10) {
        const next = ROUND.map((round) => round * size).find((at) => at >= best * WELL_AHEAD);

        if (next !== undefined) {
            return Math.min(next, most);
        }
    }

    return most;
}
