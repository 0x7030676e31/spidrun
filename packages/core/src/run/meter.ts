import type { RunState } from "./types";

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

interface MeterPoint {
    value: number;
    /** When `value` was last set. */
    at: number;
    correct: number;
}

/** The meter right after the last correct digit; null before the first input. */
function lastPoint(state: RunState): MeterPoint | null {
    if (state.startedAt === null) {
        return null;
    }

    let point: MeterPoint = { value: 1, at: state.startedAt, correct: 0 };

    for (const entry of state.entries) {
        if (!entry.correct) {
            continue;
        }

        const drained = Math.max(
            0,
            point.value - (noMercyDrain(point.correct) * (entry.t - point.at)) / MS_PER_SEC,
        );
        const correct = point.correct + 1;
        const value = isMeterMilestone(correct) ? 1 : Math.min(1, drained + METER_REFILL);

        point = { value, at: entry.t, correct };
    }

    return point;
}

/** 0 to 1; full before the first input. */
export function meterAt(state: RunState, t: number): number {
    const point = lastPoint(state);

    if (point === null) {
        return 1;
    }

    const seconds = Math.max(0, t - point.at) / MS_PER_SEC;

    return Math.max(0, point.value - noMercyDrain(point.correct) * seconds);
}

/** When the meter reaches 0 if nothing more is typed, to the ms; null before the first input. */
export function meterEmptiesAt(state: RunState): number | null {
    const point = lastPoint(state);

    if (point === null) {
        return null;
    }

    return Math.round(point.at + (point.value / noMercyDrain(point.correct)) * MS_PER_SEC);
}
