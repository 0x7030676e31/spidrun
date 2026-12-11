import {
    createSequence,
    dayKeyAt,
    type PiDigits,
    type RolloverChange,
    type RunRecord,
    type SequenceAction,
    type SequenceConfig,
    type SequenceState,
    sequenceToRunRecord,
    stepSequence,
} from "@spidrun/core";
import { type Accessor, createSignal } from "solid-js";

import type { Clock } from "./runController";

export interface SequenceController {
    state: Accessor<SequenceState>;
    digit(d: number): void;
    backspace(): void;
    submit(): void;
    /** Ends the session and saves it when it had started. */
    quit(): void;
    /** Never calls onFinished. */
    dispose(): void;
}

export interface SequenceControllerOptions {
    pi: PiDigits;
    config: SequenceConfig;
    mode: "sequence" | "challenge";
    clock: Clock;
    rollover: RolloverChange[];
    /** Called once when the session ends, only if it had started. */
    onFinished: (record: RunRecord) => void;
}

export function createSequenceController(o: SequenceControllerOptions): SequenceController {
    const [state, setState] = createSignal<SequenceState>(createSequence(o.config));
    let finished = false;

    function update(after: SequenceState): void {
        if (finished || after === state()) {
            return;
        }

        setState(after);

        if (after.endedAt !== null) {
            finished = true;

            if (after.startedAt !== null) {
                const localDay = dayKeyAt(new Date(after.startedAt), o.rollover);

                o.onFinished(sequenceToRunRecord(after, { mode: o.mode, localDay }));
            }
        }
    }

    function apply(action: SequenceAction): void {
        update(stepSequence(o.pi, state(), action));
    }

    return {
        state,

        digit: (digit) => apply({ type: "digit", digit, t: o.clock.now() }),
        backspace: () => apply({ type: "backspace", t: o.clock.now() }),
        submit: () => apply({ type: "submit", t: o.clock.now() }),

        // The core engine has no quit action, so the session is marked ended here.
        quit() {
            const current = state();

            if (current.endedAt === null) {
                update({ ...current, endedAt: o.clock.now() });
            }
        },

        dispose() {
            finished = true;
        },
    };
}
