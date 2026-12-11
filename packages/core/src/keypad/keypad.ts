export type KeypadKind = "phone" | "calculator";

/** 4 rows × 3 columns; null marks an empty slot. */
export type Grid = (number | null)[][];

export interface GridCell {
    row: number;
    col: number;
}

const PHONE: Grid = [
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 9],
    [null, 0, null],
];

const CALCULATOR: Grid = [
    [7, 8, 9],
    [4, 5, 6],
    [1, 2, 3],
    [null, 0, null],
];

export function keypadGrid(kind: KeypadKind): Grid {
    return (kind === "phone" ? PHONE : CALCULATOR).map((row) => [...row]);
}

/** The same ten slots as the standard grid, with the digits shuffled (Fisher–Yates). */
export function scrambledGrid(rng: () => number): Grid {
    const digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

    for (let i = digits.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [digits[i], digits[j]] = [digits[j] as number, digits[i] as number];
    }

    let next = 0;

    return PHONE.map((row) => row.map((slot) => (slot === null ? null : (digits[next++] as number))));
}

/** Where each digit sits on the grid, in typing order: the shape a group draws on the keypad. */
export function patternPath(digits: string, grid: Grid): GridCell[] {
    const cells = new Map<number, GridCell>();

    grid.forEach((row, r) => {
        row.forEach((d, c) => {
            if (d !== null) {
                cells.set(d, { row: r, col: c });
            }
        });
    });

    return [...digits].map((ch) => {
        const cell = cells.get(Number(ch));

        if (cell === undefined) {
            throw new Error(`digit ${ch} is not on the keypad`);
        }

        return cell;
    });
}
