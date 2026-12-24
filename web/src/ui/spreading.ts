import { blend, css, type Rgb } from "../lib/color";
import { part } from "../lib/timeline";

/** Light runs out from its middle over the whole screen in this time, in ms, faster and faster. */
export const SPREAD = 960;
const GROWS = 1.7;
/** How soft its edge is, in px. */
const EDGE = 130;

/** The colors around the middle, by how far out they are, from 0 to 1. The last one goes on to the corners. */
export type Sky = readonly (readonly [at: number, color: Rgb])[];

/** Where light spreads on a canvas. `full` is the way from its middle to the farthest corner. */
export interface Room {
    x: number;
    y: number;
    full: number;
    width: number;
    height: number;
}

export function roomAround(x: number, y: number, width: number, height: number): Room {
    return { x, y, width, height, full: Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) };
}

/** How far out the light is after `ms`, and when it gets as far as `far`. */
export const frontAt = (full: number, ms: number): number => full * part(ms, 0, SPREAD) ** GROWS;
export const reaches = (full: number, far: number): number => SPREAD * Math.min(1, far / full) ** (1 / GROWS);

function colorAt(sky: Sky, k: number): Rgb {
    const next = sky.findIndex(([at]) => at >= k);
    const [from, to] = [sky[next - 1], sky[next]];

    if (!to) {
        return sky.at(-1)?.[1] ?? [0, 0, 0];
    }

    return from ? blend(from[1], to[1], (k - from[0]) / (to[0] - from[0])) : to[1];
}

/** `sky` as far as `front`, with a soft edge beyond it. */
export function paintSky(g: CanvasRenderingContext2D, room: Room, sky: Sky, front = room.full): void {
    const { x, y, full, width, height } = room;

    if (front <= 0) {
        return;
    }

    const reach = front + EDGE * Math.min(1, front / full);
    const inner = Math.max(0, reach - EDGE) / reach;
    const light = g.createRadialGradient(x, y, 0, x, y, reach);
    const stop = (k: number, alpha: number): void =>
        light.addColorStop(k, css(colorAt(sky, (k * reach) / full), alpha));

    for (const [at] of sky) {
        if ((at * full) / reach < inner) {
            stop((at * full) / reach, 1);
        }
    }

    stop(inner, 1);
    stop(inner + (1 - inner) * 0.5, 0.5);
    stop(1, 0);
    g.fillStyle = light;
    g.fillRect(0, 0, width, height);
}

/** A ring of light as far out as `far`, `wide` to each side. */
export function paintRing(
    g: CanvasRenderingContext2D,
    { x, y, width, height }: Room,
    color: Rgb,
    far: number,
    wide: number,
    alpha: number,
): void {
    const reach = far + wide;
    const from = Math.max(0, far - wide) / reach;
    const ring = g.createRadialGradient(x, y, 0, x, y, reach);
    ring.addColorStop(from, css(color, 0));
    ring.addColorStop(Math.max(from, far / reach), css(color, alpha));
    ring.addColorStop(1, css(color, 0));
    g.fillStyle = ring;
    g.fillRect(0, 0, width, height);
}
