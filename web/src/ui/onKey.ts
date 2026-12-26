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

/** The same as `onKey` for a page that can have a sheet in front of it, which then has the keys to itself. */
export function onPageKey(handle: (event: KeyboardEvent) => void): void {
    onKey((event) => {
        if (!document.querySelector("dialog[open]")) {
            handle(event);
        }
    });
}

/**
 * Listens to the whole window's keys while a screen is up. Android's back button arrives here as Escape. `isFirst` is for
 * something open on a page, which has to hear of it before the page does.
 */
export function onKey(handle: (event: KeyboardEvent) => void, isFirst = false): void {
    onMount(() => {
        window.addEventListener("keydown", handle, isFirst);
        onCleanup(() => window.removeEventListener("keydown", handle, isFirst));
    });
}
