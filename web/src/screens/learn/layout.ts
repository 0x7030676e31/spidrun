import { CHECKPOINT_EVERY, CHUNKS, type Learning, type NextUp } from "@spidrun/core";

/** The path in px, from its top. A unit is ten chunks and the checkpoint after them, under a heading from the second on. */
export const ROW = 88;
const TOP = 18;
const GAP = 16;
/** Room for what is written under the last unit. */
const FOOT = 110;
/** Under the very last one there is only room for its bubble. */
const LAST_FOOT = 250;
const UNITS = CHUNKS / CHECKPOINT_EVERY;
/** Units ahead of the player that can already be seen. */
const AHEAD = 2;

/** How far each chunk leans from the middle. */
export const SWAY = [0, -46, -70, -46, 0, 46, 70, 46];

/** A stop on the path: a chunk, or the checkpoint after a unit. */
export type Stop = { chunk: number } | { checkpoint: number };

/** What can be pressed on the path: a stop, or Rho next to the one he is at. */
export type Pressed = Stop | "rho";

export const unitOfChunk = (chunk: number): number => Math.floor((chunk - 1) / CHECKPOINT_EVERY);

export function unitTop(unit: number): number {
    return unit === 0 ? TOP : TOP + 11 * ROW + GAP + (unit - 1) * (12 * ROW + GAP);
}

export function unitOf(stop: Stop): number {
    return "chunk" in stop ? unitOfChunk(stop.chunk) : stop.checkpoint;
}

export function stopTop(stop: Stop): number {
    const unit = unitOf(stop);
    const row = "chunk" in stop ? (stop.chunk - 1) % CHECKPOINT_EVERY : CHECKPOINT_EVERY;

    return unitTop(unit) + (unit > 0 ? ROW : 0) + row * ROW;
}

export function stopX(stop: Stop): number {
    return "chunk" in stop ? (SWAY[((stop.chunk - 1) % CHECKPOINT_EVERY) % SWAY.length] ?? 0) : 0;
}

/** Where Rho stands next to a stop, from the middle of the path: on the side with room. */
export const besideX = (stop: Stop): number => beside(stopX(stop));

export const beside = (x: number): number => (x === 0 ? -116 : x < 0 ? 102 : -102);

/** Where the flag of the player's goal stands next to its stop: on the other side than Rho would. */
export const flagX = (stop: Stop): number => stopX(stop) - 84 * Math.sign(besideX(stop) - stopX(stop));

export function standing(next: NextUp): Stop {
    return next.kind === "checkpoint" ? { checkpoint: next.index } : { chunk: next.chunk };
}

export function shownUnits(at: Stop): number {
    return Math.min(UNITS, unitOf(at) + AHEAD);
}

export function hasMore(units: number): boolean {
    return units < UNITS;
}

export function pathHeight(units: number): number {
    return unitTop(units) + (hasMore(units) ? FOOT : LAST_FOOT);
}

export type StopState = "done" | "now" | "locked";

export function stateOf(stop: Stop, { learned, checkpoints }: Learning, at: Stop): StopState {
    if ("chunk" in stop ? stop.chunk <= learned : stop.checkpoint < checkpoints) {
        return "done";
    }

    const isHere =
        "chunk" in stop
            ? "chunk" in at && at.chunk === stop.chunk
            : "checkpoint" in at && at.checkpoint === stop.checkpoint;

    return isHere ? "now" : "locked";
}
