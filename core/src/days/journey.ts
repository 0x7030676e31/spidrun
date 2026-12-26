/** A road has this many stops at most, so that each of them counts. */
const MOST_STOPS = 5;
const STEPS = [1, 2, 2.5, 5];
/** Closer than this to either end of the road, as a share of the way between two stops, there is no room for one. */
const CLEAR = 0.5;

/** How far apart the stops of a road are: the smallest round number that doesn't put too many on it. */
function stepOn(length: number): number {
    for (let size = 1; ; size *= 10) {
        const step = STEPS.map((round) => round * size).find(
            (each) => each >= MOST_STOPS && Number.isInteger(each) && length / each <= MOST_STOPS + 1,
        );

        if (step !== undefined) {
            return step;
        }
    }
}

/** The round numbers to pass between where a road starts and its goal. */
export function stopsBetween(start: number, goal: number): number[] {
    const step = stepOn(goal - start);
    const stops: number[] = [];

    for (let at = (Math.floor(start / step) + 1) * step; goal - at >= step * CLEAR; at += step) {
        if (at - start >= step * CLEAR) {
            stops.push(at);
        }
    }

    return stops;
}

/** Where the road to a goal starts: at the last goal reached before it, or at the first digit. */
export const roadFrom = (goal: number, reached: readonly number[]): number =>
    Math.max(0, ...reached.filter((at) => at < goal));

/** Whether a run that fell short of the best one got at least half as far on the road, which is worth a look at it. */
export const isGoodTry = (run: number, best: number, start: number): boolean =>
    run <= best && best > start && run - start >= (best - start) / 2;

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
