import { onCleanup } from "solid-js";

import { log } from "../lib/log";

/**
 * Shows a dialog in front of everything for as long as its component is there. Call it in `onMount`.
 *
 * After a dialog, Chromium can keep an element inert that was animated before, with everything in it, from its next
 * animation on. `data-recheck` has a rule for every element, so changing it makes each one's style be worked out anew.
 * Changing something they only inherit isn't enough.
 */
export function openModal(dialog: HTMLDialogElement): void {
    const before = document.activeElement;
    dialog.showModal();
    log("sheet", () => `"${dialog.ariaLabel}" opens`);

    onCleanup(() => {
        log("sheet", () => `"${dialog.ariaLabel}" is gone`);
        // Once the dialog has left the page.
        queueMicrotask(() => {
            document.documentElement.toggleAttribute("data-recheck");

            // The keys go back to where they were, unless something took them already.
            if (document.activeElement === document.body && before instanceof HTMLElement) {
                before.focus({ preventScroll: true });
            }
        });
    });
}
