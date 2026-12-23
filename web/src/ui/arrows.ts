const STEPS: Partial<Record<string, number>> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };

/** For a group of radio buttons: which of the `count` an arrow key leads to from `at`. Null for any other key. */
export function arrowTo(event: KeyboardEvent, at: number, count: number): number | null {
    const step = STEPS[event.key];

    if (step === undefined || count === 0) {
        return null;
    }

    event.preventDefault();

    return (Math.max(at, step < 0 ? 0 : -1) + step + count) % count;
}
