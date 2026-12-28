import { clamp, mix } from "../../ui/rhoRig";
import type { Trip } from "./lands";
import { ROADS } from "./roads";

/** Where the picture of the land lies on the stage. It is half again as high as it is wide. */
export interface Frame {
    x: number;
    y: number;
    size: number;
}

export interface Spot {
    x: number;
    y: number;
    /** Everything is a little larger further down. */
    scale: number;
    /** Points across the road, one long. */
    acrossX: number;
    acrossY: number;
}

const COUNT = 260;
export const TALL = 1.5;
/** How far the start of the road is from the bottom of the stage at least. In px. */
const FOOT = 24;
/** The part of the road that comes before its start. */
const LEAD = 0.05;

/** A curve through the traced points. */
function curveOf(points: readonly number[]): [number, number][] {
    const last = points.length / 2 - 1;
    const point = (i: number, axis: 0 | 1): number => points[2 * i + axis] ?? 0;
    const near = (i: number, axis: 0 | 1): number =>
        i < 0
            ? 2 * point(0, axis) - point(1, axis)
            : i > last
              ? 2 * point(last, axis) - point(last - 1, axis)
              : point(i, axis);

    return Array.from({ length: 4 * last + 1 }, (_, n) => {
        const i = Math.min(last - 1, Math.floor(n / 4));
        const k = n / 4 - i;
        const at = (axis: 0 | 1): number => {
            const [a, b, c, d] = [near(i - 1, axis), near(i, axis), near(i + 1, axis), near(i + 2, axis)];

            return (
                (b +
                    ((c - a) * k + (2 * a - 5 * b + 4 * c - d) * k ** 2 + (3 * b - a - 3 * c + d) * k ** 3) /
                        2) /
                1000
            );
        };

        return [at(0), at(1)];
    });
}

/** The same curve as points that are all equally far apart, so that a step is a step everywhere on it. */
function even(curve: readonly [number, number][]): [number, number][] {
    const far = [0];

    for (let i = 1; i < curve.length; i++) {
        const [[ax, ay], [bx, by]] = [curve[i - 1] ?? [0, 0], curve[i] ?? [0, 0]];
        far.push((far[i - 1] ?? 0) + Math.hypot(bx - ax, (by - ay) * TALL));
    }

    const all = far.at(-1) ?? 0;
    let i = 1;

    return Array.from({ length: COUNT }, (_, n) => {
        const to = (all * n) / (COUNT - 1);

        while (i < curve.length - 1 && (far[i] ?? 0) < to) {
            i++;
        }

        const [from, next] = [far[i - 1] ?? 0, far[i] ?? 0];
        const k = next === from ? 0 : clamp((to - from) / (next - from));
        const [[ax, ay], [bx, by]] = [curve[i - 1] ?? [0, 0], curve[i] ?? [0, 0]];

        return [mix(ax, bx, k), mix(ay, by, k)];
    });
}

/** The road on the stage. Its face, the green part, the stops and Rho all take their place from here. */
export class Way {
    readonly #spots: Spot[];
    /** How far along the road the start is that can be seen. */
    readonly #lead: number;

    constructor(
        readonly trip: Trip,
        readonly frame: Frame,
        height = Number.POSITIVE_INFINITY,
        /** Another road than the land's own, traced the same way, and how wide a land it is made for. */
        { road, made = frame.size }: { road?: readonly number[]; made?: number } = {},
    ) {
        const flat = even(curveOf(road ?? ROADS[trip.land.id])).map(([u, v]) => ({
            x: frame.x + (trip.isFlipped ? 1 - u : u) * frame.size,
            y: frame.y + v * TALL * frame.size,
            scale: (mix(0.78, 1.06, v) * made) / 360,
        }));

        this.#spots = flat.map((spot, i) => {
            const [a, b] = [flat[Math.max(0, i - 1)] ?? spot, flat[Math.min(COUNT - 1, i + 1)] ?? spot];
            const length = Math.hypot(b.x - a.x, b.y - a.y);

            return { ...spot, acrossX: (a.y - b.y) / length, acrossY: (b.x - a.x) / length };
        });

        const seen = flat.findIndex(({ y }) => y <= height - FOOT) / (COUNT - 1);
        this.#lead = Math.max(LEAD, seen);
    }

    /** The place so far along the whole road, from 0 to 1. */
    along(far: number): Spot {
        const at = clamp(far) * (COUNT - 1);
        const i = Math.min(COUNT - 2, Math.floor(at));
        const [a, b] = [this.#spots[i] as Spot, this.#spots[i + 1] as Spot];
        const k = at - i;

        return {
            x: mix(a.x, b.x, k),
            y: mix(a.y, b.y, k),
            scale: mix(a.scale, b.scale, k),
            acrossX: mix(a.acrossX, b.acrossX, k),
            acrossY: mix(a.acrossY, b.acrossY, k),
        };
    }

    /** How far along the road so many digits are. */
    farOf(digits: number): number {
        const { start, goal } = this.trip;

        return mix(this.#lead, 1, clamp((digits - start) / (goal - start)));
    }

    spotOf(digits: number): Spot {
        return this.along(this.farOf(digits));
    }

    get end(): Spot {
        return this.along(1);
    }

    /** How long the road between two numbers of digits is on the stage, in px. */
    between(from: number, to: number): number {
        const [a, b] = [this.farOf(from), this.farOf(to)];
        let length = 0;

        for (let i = 0; i < 60; i++) {
            const [p, q] = [this.along(mix(a, b, i / 60)), this.along(mix(a, b, (i + 1) / 60))];
            length += Math.hypot(q.x - p.x, q.y - p.y);
        }

        return length;
    }
}

/** The land from edge to edge, with its flag in view on any stage. */
export function frameOn(trip: Trip, width: number, height: number): Frame {
    const size = Math.max(width, (height - 40) / TALL);
    const flag = (ROADS[trip.land.id].at(-1) ?? 0) / 1000;
    /** From the top of the stage to the foot of the flag, with room to lift it. */
    const head = 14 + 0.19 * size;

    return {
        size,
        x: (width - size) / 2,
        y: Math.max(height - 10 - TALL * size, head - flag * TALL * size),
    };
}
