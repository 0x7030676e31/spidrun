/** Somewhere between two numbers, for things that only have to look loose. */
export function between(from: number, to: number): number {
    return from + Math.random() * (to - from);
}
