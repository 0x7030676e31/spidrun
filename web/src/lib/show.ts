import { finishEntrances, isCalm } from "./motion";

/** A run of moments one after another that a tap can hurry. */
export interface Show {
    /** What is left is over at once: the player hurried it, or asked for less motion. */
    readonly isFast: boolean;
    rest(ms: number): Promise<void>;
    /** Calls `step` with how far it is, from 0 to 1, on every frame. Always ends on 1. */
    move(ms: number, step: (k: number) => void): Promise<void>;
    hurry(): void;
    /** Goes on at its own pace after it was hurried. */
    slow(): void;
    /** Its screen is gone: nothing that waits goes on. */
    stop(): void;
}

export function startShow(): Show {
    let isFast = isCalm();
    let isOver = false;
    const waiting = new Set<() => void>();

    return {
        get isFast() {
            return isFast;
        },

        rest(ms) {
            return new Promise((resolve) => {
                if (isOver) {
                    return;
                }

                if (isFast) {
                    finishEntrances();
                    resolve();
                    return;
                }

                const end = (): void => {
                    clearTimeout(timer);
                    waiting.delete(end);
                    resolve();
                };
                const timer = setTimeout(end, ms);
                waiting.add(end);
            });
        },

        move(ms, step) {
            return new Promise((resolve) => {
                const start = performance.now();

                const frame = (): void => {
                    if (isOver) {
                        return;
                    }

                    const k = isFast ? 1 : Math.min(1, (performance.now() - start) / ms);
                    step(k);

                    if (k < 1) {
                        requestAnimationFrame(frame);
                    } else {
                        resolve();
                    }
                };

                frame();
            });
        },

        hurry() {
            isFast = true;
            finishEntrances();

            for (const end of [...waiting]) {
                end();
            }
        },

        slow() {
            isFast = isCalm();
        },

        stop() {
            isOver = true;
            waiting.clear();
        },
    };
}
