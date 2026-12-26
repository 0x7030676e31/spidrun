import { type Level, xpToReach } from "@spidrun/core";

import { type Bend, cut, draw, type Point } from "../../lib/bends";

/** The road in px, climbed from the bottom, with a stop every ten levels. It ends at the second gate ahead. */
export const WIDTH = 320;
const LEFT = 66;
const RIGHT = 254;
const MIDDLE = WIDTH / 2;
/** From the bottom to the first stop, and from the last one to the top. */
const FOOT = 70;
const HEAD = 92;
/** How far apart stops are, before a gate, and before the one the road fades towards. */
const STEP = 148;
const TO_GATE = 236;
const TO_LAST = 300;
const TENTH = 10;
/** A gem changes its shape here. */
const GATE = 100;
/** The part of a bend between two gems that isn't under either, so nobody ever stands on one. */
const CLEAR = { from: 0.36, length: 0.34 } as const;

export interface RoadStop {
    level: number;
    x: number;
    y: number;
    isGate: boolean;
    state: "reached" | "next" | "ahead";
}

export interface Road {
    height: number;
    /** From the lowest up. */
    stops: RoadStop[];
    /** SVG path data: all of it up to the next gate, what was walked, and what is too far to say. */
    base: string;
    walked: string;
    far: string;
    /** Where the player is, and which side of them has room. */
    here: { x: number; y: number; side: "left" | "right" };
}

/** Leaves one stop and arrives at the next straight up. */
function bendOf([x1, y1]: Point, [x2, y2]: Point): Bend {
    const middle = (y1 + y2) / 2;

    return [
        [x1, y1],
        [x1, middle],
        [x2, middle],
        [x2, y2],
    ];
}

export function roadOf({ level, into }: Level): Road {
    const gate = Math.floor(level / GATE) * GATE + GATE;
    const levels = [1, ...Array.from({ length: gate / TENTH }, (_, i) => (i + 1) * TENTH), gate + GATE];
    const last = levels.length - 1;
    const below = levels.filter((stop) => stop <= level).length - 1;

    const ups: number[] = [];
    for (const [i, stop] of levels.entries()) {
        const step = i === last ? TO_LAST : stop % GATE === 0 ? TO_GATE : STEP;
        ups.push(i === 0 ? FOOT : (ups[i - 1] ?? 0) + step);
    }

    const height = (ups[last] ?? 0) + HEAD;
    const points = levels.map((stop, i): Point => {
        const isMiddle = stop === 1 || stop % GATE === 0;

        return [isMiddle ? MIDDLE : i % 2 === 1 ? LEFT : RIGHT, height - (ups[i] ?? 0)];
    });
    const bends = points.slice(1).map((point, i) => bendOf(points[i] ?? point, point));

    const from = xpToReach(levels[below] ?? 1);
    const to = xpToReach(levels[below + 1] ?? gate);
    const share = (xpToReach(level) + into - from) / (to - from);
    const bend = bends[below] ?? bendOf([MIDDLE, height], [MIDDLE, 0]);
    const walked = cut(bend, CLEAR.from + CLEAR.length * share);
    const [[start], , , [end]] = bend;

    return {
        height,
        stops: levels.map((stop, i) => ({
            level: stop,
            x: points[i]?.[0] ?? MIDDLE,
            y: points[i]?.[1] ?? 0,
            isGate: stop % GATE === 0,
            state: i <= below ? "reached" : i === below + 1 ? "next" : "ahead",
        })),
        base: draw(bends.slice(0, -1)),
        walked: draw([...bends.slice(0, below), walked]),
        far: draw(bends.slice(-1)),
        here: {
            x: walked[3][0],
            y: walked[3][1],
            side: start < MIDDLE || (start === MIDDLE && end > MIDDLE) ? "left" : "right",
        },
    };
}
