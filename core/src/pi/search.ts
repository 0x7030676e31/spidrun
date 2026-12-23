/** Everywhere `digits` occurs in `pi`, overlaps included: positions of the first digit, 1-indexed after the decimal point. */
export function findDigits(pi: string, digits: string): number[] {
    const positions: number[] = [];

    if (digits !== "") {
        for (let at = pi.indexOf(digits); at !== -1; at = pi.indexOf(digits, at + 1)) {
            positions.push(at + 1);
        }
    }

    return positions;
}

/** Finds what someone typed or pasted, however it is spaced. Starting with "3." it means the start of pi. */
export function findTyped(pi: string, text: string): { digits: string; positions: number[] } {
    const start = /^\s*3\s*[.,]/.exec(text)?.[0];
    const digits = text.slice(start?.length ?? 0).replace(/\D/g, "");

    if (start === undefined) {
        return { digits, positions: findDigits(pi, digits) };
    }

    return { digits, positions: digits !== "" && pi.startsWith(digits) ? [1] : [] };
}
