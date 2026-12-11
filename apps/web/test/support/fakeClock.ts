import type { Clock } from "../../src/state/runController";

export interface FakeClock extends Clock {
    time: number;
    /** Advances time and fires every interval callback due on the way, once per interval. */
    advance(ms: number): void;
    activeIntervals(): number;
}

export function createFakeClock(start: number): FakeClock {
    const timers = new Map<number, { fn: () => void; ms: number; next: number }>();
    let nextId = 0;

    const clock: FakeClock = {
        time: start,

        now: () => clock.time,

        setInterval(fn, ms) {
            const id = nextId++;
            timers.set(id, { fn, ms, next: clock.time + ms });

            return () => {
                timers.delete(id);
            };
        },

        advance(ms) {
            const target = clock.time + ms;

            for (;;) {
                const due = [...timers.values()]
                    .filter((t) => t.next <= target)
                    .sort((a, b) => a.next - b.next)[0];

                if (due === undefined) {
                    break;
                }

                clock.time = due.next;
                due.next += due.ms;
                due.fn();
            }

            clock.time = target;
        },

        activeIntervals: () => timers.size,
    };

    return clock;
}
