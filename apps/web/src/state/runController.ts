import {
    createRun,
    dayKeyAt,
    type PiDigits,
    type RolloverChange,
    type RunAction,
    type RunConfig,
    type RunEvent,
    type RunRecord,
    type RunState,
    step,
    toRunRecord,
} from "@spidrun/core";
import { type Accessor, createSignal } from "solid-js";

const TICK_MS = 1000;

export interface Clock {
    now(): number;
    /** Returns a function that stops the interval. */
    setInterval(fn: () => void, ms: number): () => void;
}

export const systemClock: Clock = {
    now: () => Date.now(),

    setInterval(fn, ms) {
        const id = window.setInterval(fn, ms);

        return () => window.clearInterval(id);
    },
};

export interface RunController {
    state: Accessor<RunState>;
    /** Called synchronously after each action with only the events that action appended. */
    onEvents(fn: (events: RunEvent[]) => void): void;
    digit(d: number): void;
    backspace(): void;
    submit(): void;
    quit(): void;
    /** Checks the clock now, as the one-second tick does: ends an idle or drained run on the spot. */
    tick(): void;
    /** Stops ticking. Never calls onFinished. */
    dispose(): void;
}

export interface RunControllerOptions {
    pi: PiDigits;
    config: RunConfig;
    clock: Clock;
    rollover: RolloverChange[];
    /** Ranked only. */
    threshold: number | null;
    /** Called once when the run ends, only if it had started. */
    onFinished: (record: RunRecord) => void;
}

export function createRunController(o: RunControllerOptions): RunController {
    const [state, setState] = createSignal<RunState>(createRun(o.config));
    const listeners: Array<(events: RunEvent[]) => void> = [];
    let finished = false;

    const stopTicking = o.clock.setInterval(() => apply({ type: "tick", t: o.clock.now() }), TICK_MS);

    function apply(action: RunAction): void {
        if (finished) {
            return;
        }

        const before = state();
        const after = step(o.pi, before, action);

        if (after === before) {
            return;
        }

        setState(after);

        const events = after.events.slice(before.events.length);

        if (events.length > 0) {
            for (const listener of listeners) {
                try {
                    listener(events);
                } catch (error) {
                    console.error(error);
                }
            }
        }

        if (after.endedAt !== null) {
            finish(after);
        }
    }

    function finish(ended: RunState): void {
        finished = true;
        stopTicking();

        if (ended.startedAt !== null) {
            const localDay = dayKeyAt(new Date(ended.startedAt), o.rollover);

            o.onFinished(toRunRecord(ended, { localDay, threshold: o.threshold }));
        }
    }

    return {
        state,

        onEvents(fn) {
            listeners.push(fn);
        },

        digit: (digit) => apply({ type: "digit", digit, t: o.clock.now() }),
        backspace: () => apply({ type: "backspace", t: o.clock.now() }),
        submit: () => apply({ type: "submit", t: o.clock.now() }),
        quit: () => apply({ type: "quit", t: o.clock.now() }),
        tick: () => apply({ type: "tick", t: o.clock.now() }),

        dispose() {
            finished = true;
            stopTicking();
        },
    };
}
