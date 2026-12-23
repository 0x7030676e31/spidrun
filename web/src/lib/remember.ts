import { type Accessor, createSignal } from "solid-js";

/** A choice kept in this browser. Without storage it lasts until the app closes. `read` returns null for what it can't use. */
export function rememberAs<T>(
    name: string,
    first: T,
    read: (kept: unknown) => T | null,
): [Accessor<T>, (value: T) => void] {
    const key = `spidrun:${name}`;
    let kept: T | null = null;

    try {
        kept = read(JSON.parse(localStorage.getItem(key) ?? "null"));
    } catch {
        // Storage is blocked, or what it holds is broken.
    }

    const [value, setValue] = createSignal(kept ?? first);

    return [
        value,
        (next) => {
            setValue(() => next);

            try {
                localStorage.setItem(key, JSON.stringify(next));
            } catch {
                // Storage is blocked.
            }
        },
    ];
}

/** The same for a yes or no, kept as 1 or 0. */
export function remember(name: string, first: boolean): [Accessor<boolean>, (value: boolean) => void] {
    const [value, setValue] = rememberAs(name, Number(first), (kept) =>
        kept === 0 || kept === 1 ? kept : null,
    );

    return [() => value() === 1, (next) => setValue(Number(next))];
}
