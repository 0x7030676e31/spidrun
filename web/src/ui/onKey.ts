import { onCleanup, onMount } from "solid-js";

/** Escape and Android's Back leave a screen that was opened from another one. A sheet in front takes its own. */
export function onEscape(leave: () => void): void {
    onKey((event) => {
        if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector("dialog[open]")) {
            event.preventDefault();
            leave();
        }
    });
}

/** Listens to the whole window's keys while a screen is up. Android's back button arrives here as Escape. */
export function onKey(handle: (event: KeyboardEvent) => void): void {
    onMount(() => {
        window.addEventListener("keydown", handle);
        onCleanup(() => window.removeEventListener("keydown", handle));
    });
}
