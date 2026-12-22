import { onCleanup, onMount } from "solid-js";

/** Listens to the whole window's keys while a screen is up. Android's back button arrives here as Escape. */
export function onKey(handle: (event: KeyboardEvent) => void): void {
    onMount(() => {
        window.addEventListener("keydown", handle);
        onCleanup(() => window.removeEventListener("keydown", handle));
    });
}
