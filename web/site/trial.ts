/** The digits the welcome teaches: two groups of five, as a real lesson starts. */
export const TRIAL = "1415926535";

export interface Step {
    /** The first and the one-past-last index in `TRIAL`. */
    from: number;
    to: number;
    /** Typed from memory, not along the path. */
    recall: boolean;
}

/** A, then B, then both: each group along its path first and from memory after. */
export const STEPS: readonly Step[] = [
    { from: 0, to: 5, recall: false },
    { from: 0, to: 5, recall: true },
    { from: 5, to: 10, recall: false },
    { from: 5, to: 10, recall: true },
    { from: 0, to: 10, recall: true },
];

export interface Trial {
    step: number;
    /** Index in `TRIAL` of the digit asked for. */
    place: number;
    /** A recall with a slip doesn't count and is asked again. */
    slipped: boolean;
}

export type Pressed = "right" | "wrong" | "again" | "done";

export const TRIAL_START: Trial = { step: 0, place: 0, slipped: false };

export function stepOf(trial: Trial): Step {
    return STEPS[trial.step] ?? { from: 0, to: 0, recall: false };
}

/** After "done" the step is over and `nextStep` starts the one after it. */
export function press(trial: Trial, digit: string): { trial: Trial; result: Pressed } {
    const step = stepOf(trial);

    if (TRIAL[trial.place] !== digit) {
        return { trial: { ...trial, slipped: true }, result: "wrong" };
    }

    if (trial.place + 1 < step.to) {
        return { trial: { ...trial, place: trial.place + 1 }, result: "right" };
    }

    return step.recall && trial.slipped
        ? { trial: { ...trial, place: step.from, slipped: false }, result: "again" }
        : { trial: { ...trial, place: step.to }, result: "done" };
}

export function nextStep(trial: Trial): Trial {
    const step = trial.step + 1;

    return { step, place: STEPS[step]?.from ?? 0, slipped: false };
}
