import { type DayKey, mainStops, type Stop } from "@spidrun/core";

import type { Thing } from "./things";

/** The color of the land around so many digits. */
const LANDS: readonly (readonly [digits: number, color: string])[] = [
    [10, "#6cc04a"],
    [50, "#62be4c"],
    [100, "#58bc50"],
    [250, "#4bb85c"],
    [500, "#3cb372"],
    [1000, "#2eae8c"],
    [2500, "#2f9fc0"],
    [5000, "#5a86dc"],
    [10_000, "#8a74de"],
    [25_000, "#b56cd0"],
    [50_000, "#e07aa6"],
    [100_000, "#f0a24e"],
];

const CAMPS: readonly Thing[] = ["tent", "bench", "lamp", "pond", "fire", "cherry", "windmill"];
const PLANTS: readonly (readonly [Thing, Thing])[] = [
    ["flowers", "bush"],
    ["stones", "flowers"],
    ["pine", "mushrooms"],
    ["bush", "stones"],
];

/** More than this is a road nobody looks at to its end. */
const MOST = 40;
/** In px: where the first digit is, and how much road there is after the last thing on it. */
const [START, END] = [58, 96];
/** The road from one stop to the next, and from the best run to the goal. It is longer for more digits. */
const [STEP, AHEAD] = [
    [140, 216],
    [160, 330],
] as const;
/** Numbers under the road need this much between them. */
const APART = 64;
/** A flag that was reached stands behind the one who got there. */
const BEHIND = 60;

export interface Way {
    width: number;
    stops: readonly { at: number; day: DayKey; x: number; thing: Thing }[];
    plants: readonly { x: number; thing: Thing; size: number }[];
    /** The goals that were reached, where the best run first went past them. */
    flags: readonly { goal: number; x: number }[];
    /** Null once the goal is reached: then its flag is one of those. */
    goalX: number | null;
    /** The digits after the best run that are learned already, as far as the goal. */
    known: { to: number; x: number; isSign: boolean } | null;
    /** A gradient for the ground. */
    land: string;
    xOf: (digits: number) => number;
}

/** From the first length to the second, the more digits the longer. */
const long = ([least, most]: readonly [number, number], from: number, to: number): number =>
    least + (most - least) * Math.min(1, Math.log2(to / Math.max(from, 5)) / 2);

function landAt(digits: number): string {
    return LANDS.filter(([from]) => from <= digits).at(-1)?.[1] ?? "#6cc04a";
}

/**
 * The player's own road: a stop for every day the best run went further, and after the last one what is left to the
 * goal. Nothing comes after that, so nobody is shown more than they asked for.
 */
export function wayOf(way: {
    stops: readonly Stop[];
    goal: number;
    reached: readonly number[];
    learned: number;
}): Way {
    const main = mainStops(way.stops, MOST);
    const best = main.at(-1)?.at ?? 0;
    const points: [digits: number, x: number][] = [[0, START]];

    for (const { at } of main) {
        const [from, x] = points.at(-1) ?? [0, START];
        points.push([at, x + long(STEP, from, at)]);
    }

    const here = points.at(-1)?.[1] ?? START;
    const goalX = way.goal > best ? here + long(AHEAD, best, way.goal) : null;
    const known = Math.min(way.learned, way.goal);
    let knownX = here;

    if (goalX !== null) {
        knownX += ((goalX - here) * Math.max(0, known - best)) / (way.goal - best);
        points.push([way.goal, goalX]);
    }

    const xOf = (digits: number): number => {
        const next = points.findIndex(([at]) => at >= digits);
        const [to, toX] = points.at(next) ?? [0, START];
        const [from, fromX] = points[next - 1] ?? [to, toX];

        return to === from ? toX : fromX + ((toX - fromX) * (digits - from)) / (to - from);
    };

    const last = points.at(-1)?.[1] ?? START;
    const reached = new Map<number, number>();

    // Two that were passed on the same day would stand in each other.
    for (const goal of [...way.reached, ...(goalX === null ? [way.goal] : [])].sort((a, b) => a - b)) {
        const stop = points.find(([at]) => at >= goal);

        if (stop && goal <= best) {
            reached.set(stop[1] - BEHIND, goal);
        }
    }

    return {
        width: last + END,
        stops: main.map(({ at, day }, i) => ({
            at,
            day,
            x: points[i + 1]?.[1] ?? START,
            thing: CAMPS[i % CAMPS.length] ?? "tent",
        })),
        plants: points.slice(0, -1).flatMap(([, x], i) => {
            const room = (points[i + 1]?.[1] ?? x) - x;
            const [first, second] = PLANTS[i % PLANTS.length] ?? ["bush", "flowers"];
            const isAhead = goalX !== null && i === points.length - 2;

            // Those of the last stretch leave room for the flag, and all others for the camp they come after.
            return isAhead
                ? [
                      { x: x + room * 0.52, thing: first, size: 34 },
                      { x: x + room * 0.78, thing: second, size: 26 },
                  ].filter((plant) => plant.x > x + 78)
                : [{ x: x + room / 2 + 12, thing: i % 2 ? first : second, size: 26 }];
        }),
        flags: [...reached].map(([x, goal]) => ({ x, goal })),
        goalX,
        known:
            goalX !== null && known > best
                ? {
                      to: known,
                      x: knownX,
                      isSign: knownX - here >= APART && goalX - knownX >= APART,
                  }
                : null,
        land: `linear-gradient(90deg, ${points.map(([at, x]) => `${landAt(at)} ${Math.round(x)}px`).join(", ")})`,
        xOf,
    };
}
