import { type Accessor, createSignal } from "solid-js";

/** A choice kept in this browser. Without storage it lasts until the app closes. */
export function remember(name: string, first: boolean): [Accessor<boolean>, (value: boolean) => void] {
    const key = `spidrun:${name}`;
    let kept: string | null = null;

    try {
        kept = localStorage.getItem(key);
    } catch {
        // Storage is blocked.
    }

    const [value, setValue] = createSignal(kept === null ? first : kept === "1");

    return [
        value,
        (next) => {
            setValue(next);

            try {
                localStorage.setItem(key, next ? "1" : "0");
            } catch {
                // Storage is blocked.
            }
        },
    ];
}
