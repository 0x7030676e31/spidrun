import { log } from "../lib/log";

/** A press that worked has clicked by then, in ms after the lift. */
const LATE = 400;

const nameOf = (button: Element): string =>
    (button.getAttribute("aria-label") ?? button.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 50);

function touched(event: PointerEvent): void {
    const { target, clientX, clientY } = event;

    // Every screen covers the page, so this only happens when a whole screen has stopped listening.
    if (target === document.documentElement || target === document.body) {
        const open = [...document.querySelectorAll("dialog[open]")].map((one) => one.ariaLabel).join(", ");
        log(
            "tap",
            () => `NOTHING ANSWERS at ${Math.round(clientX)}, ${Math.round(clientY)}; open: ${open || "–"}`,
        );
        return;
    }

    const button = target instanceof Element && target.closest("button");

    if (!button) {
        return;
    }

    if (button.disabled) {
        log("tap", () => `"${nameOf(button)}" is disabled`);
        return;
    }

    const name = nameOf(button);
    const over = new AbortController();
    const listen = { signal: over.signal, capture: true };
    document.addEventListener("click", () => over.abort(), listen);
    // It became a scroll.
    document.addEventListener("pointercancel", () => over.abort(), listen);
    document.addEventListener(
        "pointerup",
        () => {
            setTimeout(() => {
                // The keypad acts when it is touched.
                if (!over.signal.aborted && !event.defaultPrevented) {
                    log("tap", () => `"${name}" was let go without a click`);
                }

                over.abort();
            }, LATE);
        },
        listen,
    );
}

/** Tells which buttons are pressed, and which presses come to nothing. */
export function watchTaps(): void {
    document.addEventListener("pointerdown", touched, true);
    document.addEventListener(
        "click",
        ({ target }) => {
            const button = target instanceof Element && target.closest("button");

            // What is typed shows in the log of the game.
            if (button && !/^\d$/.test(nameOf(button))) {
                log("tap", () => `"${nameOf(button)}"`);
            }
        },
        true,
    );
    document.addEventListener("visibilitychange", () =>
        log("phone", () => `the app is ${document.visibilityState}`),
    );
}
