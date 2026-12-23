import type { Metric } from "@spidrun/core";

import { count } from "../../lib/format";

export interface Scale {
    low: number;
    top: number;
}

const STEPS = [1, 1.6, 2, 3, 4, 5, 6, 8, 10];

function roundTop(value: number): number {
    const size = 10 ** Math.floor(Math.log10(value));

    return (STEPS.find((step) => step * size >= value) ?? 10) * size;
}

/** Amounts start at zero. Rates move in a narrow band, so theirs starts just below it. */
export function scaleOf(metric: Metric, values: readonly number[]): Scale {
    if (values.length === 0) {
        return { low: 0, top: metric === "accuracy" ? 100 : 1 };
    }

    const [least, most] = [Math.min(...values), Math.max(...values)];

    if (metric === "accuracy") {
        return { low: Math.min(90, Math.floor(least / 5) * 5), top: 100 };
    }

    if (metric === "pace") {
        const top = Math.ceil(most);

        return { low: Math.max(0, Math.min(top - 2, Math.floor(least))), top };
    }

    return { low: 0, top: Math.max(2, roundTop(most)) };
}

/** Where a value is between the two ends, in percent. */
export function heightOf(value: number, { low, top }: Scale): number {
    return (100 * (value - low)) / (top - low);
}

/** The numbers along the side, from the top. The lowest is left out when it is zero. */
export function marksOf(metric: Metric, { low, top }: Scale): { at: number; text: string }[] {
    return (low > 0 ? [1, 0.5, 0] : [1, 0.5]).map((share) => {
        const value = low + (top - low) * share;

        return {
            at: 100 * share,
            text:
                metric === "accuracy"
                    ? `${value}%`
                    : metric === "pace"
                      ? String(+value.toFixed(1))
                      : count(value),
        };
    });
}
