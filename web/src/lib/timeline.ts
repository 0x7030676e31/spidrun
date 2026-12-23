import { isCalm } from "./motion";

/** How far `ms` is through a step that begins at `start` and takes `span`, from 0 to 1. */
export function part(ms: number, start: number, span: number): number {
    return Math.min(1, Math.max(0, (ms - start) / span));
}

/** Starts and stops softly. */
export function smooth(k: number): number {
    return k * k * (3 - 2 * k);
}

/** Starts at full speed and slows down. */
export function settle(k: number): number {
    return 1 - (1 - k) ** 3;
}

/** Calls `draw` with the time passed on every frame, and always ends on exactly `length`. */
export function play(
    length: number,
    draw: (ms: number) => void,
    done: () => void,
): { finish: () => void; stop: () => void } {
    let frame = 0;
    let start: number | null = null;
    let over = false;

    const finish = (): void => {
        if (!over) {
            over = true;
            cancelAnimationFrame(frame);
            draw(length);
            done();
        }
    };

    const step = (now: number): void => {
        start ??= now;

        if (now - start >= length) {
            finish();
        } else {
            draw(now - start);
            frame = requestAnimationFrame(step);
        }
    };

    if (isCalm()) {
        finish();
    } else {
        draw(0);
        frame = requestAnimationFrame(step);
    }

    return {
        finish,
        stop() {
            over = true;
            cancelAnimationFrame(frame);
        },
    };
}
