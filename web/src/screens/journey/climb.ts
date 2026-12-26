import { type DayKey, MOST_GOAL, roundStops, type Stop } from "@spidrun/core";

import { type Bend, cut, draw, type Point, through } from "../../lib/bends";
import type { Thing } from "./things";

/** The road in px, climbed from the bottom. It swings from side to side. */
export const WIDTH = 320;
const [MIDDLE, SWING] = [WIDTH / 2, 94];
/** One swing to the right and one to the left. */
const SWINGS = [0, SWING, 0, -SWING] as const;
/** From one stop to the next, and how much more there is where the player stands. */
const [STEP, ROOM] = [104, 60];
/** From the bottom to the start, from the goal to the top, and from a reached goal on into the open. */
const [FOOT, HEAD, OPEN] = [64, 96, 280];
/** The part of the way between two stops that isn't under either, so nobody ever stands on one. */
const CLEAR = { from: 0.3, length: 0.2 } as const;
/** Something large beside each bend, and something small where the road crosses the middle. */
const [LARGE, SMALL] = [66, 44];
const PLACES: readonly Thing[] = [
    "tent",
    "bench",
    "pond",
    "cherry",
    "fire",
    "windmill",
    "sign",
    "lamp",
    "lighthouse",
];
const PLANTS: readonly Thing[] = ["flowers", "bush", "pine", "stones", "mushrooms"];

export interface Station {
    at: number;
    x: number;
    y: number;
    /** Where its words are. */
    side: "left" | "right";
    /** The goal has a flag, and so has every goal that was reached before. */
    flag: "goal" | "old" | null;
    /** When it was passed. Only the last one of a day says so. */
    day: DayKey | null;
    thing: { kind: Thing; x: number; size: number };
}

export interface Climb {
    height: number;
    /** From the start up. */
    stations: readonly Station[];
    /** The whole road, and the part after a reached goal that goes on to nowhere yet. */
    base: string;
    open: string;
    /** Which station is the goal. */
    goalAt: number;
    /** How far up so many digits are: a whole number is a station, and what is after it is on the way to the next. */
    posOf: (digits: number) => number;
    placeOf: (pos: number) => { x: number; y: number };
    /** The road from the start up to there. */
    wayTo: (pos: number) => string;
}

/** The goals that have a flag of their own next to the round numbers: one between two of them, or there'd be a forest. */
function flagsBetween(flags: readonly number[], round: readonly number[]): number[] {
    const last = new Map<number, number>();

    for (const flag of [...flags].sort((a, b) => a - b)) {
        last.set(round.filter((at) => at <= flag).length, flag);
    }

    return [...last.values()];
}

/**
 * The way to the goal: a stop at every round number, so there is always one near. Nothing comes after the goal, so
 * nobody is shown more than they asked for.
 */
export function climbOf(way: { stops: readonly Stop[]; goal: number; reached: readonly number[] }): Climb {
    const best = way.stops.at(-1)?.at ?? 0;
    const isReached = best >= way.goal;
    const round = roundStops(Math.max(best, way.goal));
    const flags = new Set([...way.reached.filter((flag) => flag <= best), way.goal]);
    const own = flagsBetween(
        [...flags].filter((flag) => flag !== way.goal && !round.includes(flag)),
        round,
    );
    const numbers = [...new Set([0, ...round, ...own, way.goal])].sort((a, b) => a - b);
    const below = numbers.filter((at) => at <= best).length - 1;
    const goesOn = isReached && best < MOST_GOAL;

    let up = FOOT;
    const ups = numbers.map((_, i) => {
        up += i === 0 ? 0 : STEP + (i === below + 1 ? ROOM : 0);

        return up;
    });
    const height = up + (goesOn ? OPEN : HEAD);
    const xAt = (i: number): number => MIDDLE + (SWINGS[i % SWINGS.length] ?? 0);
    const points = ups.map((at, i): Point => [xAt(i), height - at]);

    if (goesOn) {
        points.push([xAt(points.length), 0]);
    }

    const bends = through(points);
    const dayOf = (at: number): DayKey | null => way.stops.find((stop) => stop.at >= at)?.day ?? null;

    const posOf = (digits: number): number => {
        const i = numbers.filter((at) => at <= digits).length - 1;
        const [from, to] = [numbers[i] ?? 0, numbers[i + 1]];
        const share = to === undefined ? 0 : (digits - from) / (to - from);

        return to === undefined && !goesOn ? i : i + CLEAR.from + CLEAR.length * share;
    };

    const bendAt = (pos: number): Bend | null => {
        const bend = bends[Math.floor(pos)];

        return bend ? cut(bend, pos % 1) : null;
    };

    return {
        height,
        stations: numbers.map((at, i) => {
            const isMiddle = i % 2 === 0;
            const side = isMiddle ? (i % 4 === 0 ? "right" : "left") : xAt(i) < MIDDLE ? "right" : "left";
            const day = i > 0 && at <= best ? dayOf(at) : null;
            const next = numbers[i + 1];
            const things = isMiddle ? PLANTS : PLACES;

            return {
                at,
                x: xAt(i),
                y: height - (ups[i] ?? 0),
                side,
                flag: at === way.goal ? "goal" : flags.has(at) ? "old" : null,
                day: day !== null && next !== undefined && next <= best && dayOf(next) === day ? null : day,
                thing: {
                    kind: things[(i >> 1) % things.length] ?? "bush",
                    x: isMiddle ? MIDDLE + (side === "right" ? -SWING : SWING) : 2 * MIDDLE - xAt(i),
                    size: isMiddle ? SMALL : LARGE,
                },
            };
        }),
        base: draw(goesOn ? bends.slice(0, -1) : bends),
        open: draw(goesOn ? bends.slice(-1) : []),
        goalAt: numbers.indexOf(way.goal),
        posOf,
        placeOf(pos) {
            const [x, y] = bendAt(pos)?.[3] ?? points.at(-1) ?? [MIDDLE, 0];

            return { x, y };
        },
        wayTo(pos) {
            const last = bendAt(pos);

            return draw([...bends.slice(0, Math.floor(pos)), ...(last ? [last] : [])]);
        },
    };
}
