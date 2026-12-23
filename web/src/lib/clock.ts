/**
 * Milliseconds since 1970 that never step back. The page's own timer stops while a phone sleeps and the system clock can be
 * changed, so whichever has moved further counts.
 */
export function steadyClock(
    wall: () => number = Date.now,
    timer: () => number = () => performance.now(),
): () => number {
    const wallStart = wall();
    const timerStart = timer();
    let last = wallStart;

    return () => {
        last = Math.max(last, wall(), wallStart + timer() - timerStart);

        return last;
    };
}
