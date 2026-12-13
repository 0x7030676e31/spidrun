import type { Entry, MeterPoint, RunState } from "./types";

/** Share of a full meter each correct digit gives back. */
export const METER_REFILL = 0.1;

const DRAIN_START = 0.1;
const DRAIN_CAP = 0.25;
const DRAIN_RAMP_DIGITS = 500;
const MS_PER_SEC = 1000;

/** Share of a full meter lost per second after `correct` correct digits. */
export function noMercyDrain(correct: number): number {
    const x = Math.min(correct, DRAIN_RAMP_DIGITS) / DRAIN_RAMP_DIGITS;

    return DRAIN_START + (DRAIN_CAP - DRAIN_START) * x * x * (3 - 2 * x);
}

/** 100, 500, then every 1000: the meter refills to full there. */
export function isMeterMilestone(correct: number): boolean {
    return correct === 100 || correct === 500 || (correct > 0 && correct % 1000 === 0);
}

export function noMercyMultiplier(digits: number): 1 | 1.5 | 2 | 3 {
    if (digits >= 1000) {
        return 3;
    }

    if (digits >= 500) {
        return 2;
    }

    return digits >= 100 ? 1.5 : 1;
}

/** Every digit at the multiplier in force when it was typed, rounded down. */
export function noMercyXp(digits: number): number {
    const between = (from: number, to: number): number => Math.max(0, Math.min(digits, to) - from + 1);

    return Math.floor(
        between(1, 99) + between(100, 499) * 1.5 + between(500, 999) * 2 + between(1000, digits) * 3,
    );
}

export function startMeter(t: number): MeterPoint {
    return { value: 1, at: t, correct: 0 };
}

/** The meter right after one more correct digit at `t`. */
export function advanceMeter(point: MeterPoint, t: number): MeterPoint {
    const drained = Math.max(0, point.value - (noMercyDrain(point.correct) * (t - point.at)) / MS_PER_SEC);
    const correct = point.correct + 1;
    const value = isMeterMilestone(correct) ? 1 : Math.min(1, drained + METER_REFILL);

    return { value, at: t, correct };
}

/** The meter rebuilt from every correct entry, for when entries are taken back. */
export function foldMeter(startedAt: number, entries: readonly Entry[]): MeterPoint {
    let point = startMeter(startedAt);

    for (const entry of entries) {
        if (entry.correct) {
            point = advanceMeter(point, entry.t);
        }
    }

    return point;
}

/** 0 to 1; full before the first input. */
export function meterAt(state: RunState, t: number): number {
    const point = state.meter;

    if (point === null) {
        return 1;
    }

    const seconds = Math.max(0, t - point.at) / MS_PER_SEC;

    return Math.max(0, point.value - noMercyDrain(point.correct) * seconds);
}

/** When the meter reaches 0 if nothing more is typed, to the ms; null before the first input. */
export function meterEmptiesAt(state: RunState): number | null {
    const point = state.meter;

    if (point === null) {
        return null;
    }

    return Math.round(point.at + (point.value / noMercyDrain(point.correct)) * MS_PER_SEC);
}
