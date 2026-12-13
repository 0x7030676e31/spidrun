/**
 * Exponential smoothing that behaves the same at any frame rate: closes 1 - e^(-speed·dt) of the gap,
 * so a long frame lands on the target instead of overshooting it. `speed` is per second.
 */
export function smoothToward(current: number, target: number, speed: number, dtSec: number): number {
    return current + (target - current) * (1 - Math.exp(-speed * dtSec));
}
