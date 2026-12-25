/** On Pi Day, 14 March, typing so many digits from memory finishes a pie of so many slices. It pays nothing. */
export const PIE = { digits: 314, slices: 8 } as const;

export function slicesEaten(digits: number): number {
    return Math.min(PIE.slices, Math.floor((PIE.slices * digits) / PIE.digits));
}
