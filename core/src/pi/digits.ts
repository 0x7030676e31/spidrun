/** 1-indexed access to the digits of pi after the decimal point. */
export interface PiDigits {
    readonly length: number;
    at(pos: number): number;
    /** Inclusive on both ends. */
    slice(from: number, to: number): string;
}

export function createPiDigits(text: string): PiDigits {
    if (!/^\d+$/.test(text)) {
        throw new Error("pi digits text must contain only digits");
    }

    const check = (pos: number): void => {
        if (!Number.isInteger(pos) || pos < 1 || pos > text.length) {
            throw new RangeError(`digit position ${pos} out of range 1..${text.length}`);
        }
    };

    return {
        length: text.length,

        at(pos) {
            check(pos);

            return text.charCodeAt(pos - 1) - 48;
        },

        slice(from, to) {
            check(from);
            check(to);

            return text.slice(from - 1, to);
        },
    };
}
