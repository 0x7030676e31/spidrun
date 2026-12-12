/** A blank entry clears the setting; an entry core rejects keeps the stored value and says why. */
export function saveOptional(
    input: HTMLInputElement,
    normalize: (value: number) => number | null,
    commit: (value: number | null) => void,
    invalid: string,
    setMessage: (text: string | null) => void,
    stored: number | null,
): void {
    // A number input reports "" for text like "1e" or "-", which isn't the same as blank.
    if (input.value.trim() === "" && !input.validity.badInput) {
        setMessage(null);
        commit(null);

        return;
    }

    const value = input.validity.badInput ? null : normalize(Number(input.value));

    if (value === null) {
        input.value = stored === null ? "" : String(stored);
        setMessage(invalid);

        return;
    }

    setMessage(null);
    commit(value);
}
