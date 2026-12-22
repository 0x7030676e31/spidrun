/** A button stays down at least this long, so a quick tap is seen too. */
const DOWN = 90;
/** Something that scrolls waits this long before it goes down: the finger may be about to scroll. */
const MAYBE_SCROLL = 80;

const releases = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();
let seen: Promise<void> = Promise.resolve();

function scrolls(el: HTMLElement): boolean {
    for (let at = el.parentElement; at !== null; at = at.parentElement) {
        if (at.scrollHeight > at.clientHeight && /auto|scroll/.test(getComputedStyle(at).overflowY)) {
            return true;
        }
    }

    return false;
}

function press(button: HTMLElement, pointer: number): void {
    const over = new AbortController();
    const listen = { signal: over.signal, capture: true };
    let downAt: number | null = null;

    const down = (): void => {
        clearTimeout(releases.get(button));
        button.dataset.pressed = "";
        downAt = performance.now();
    };
    const timer = scrolls(button) ? setTimeout(down, MAYBE_SCROLL) : void down();

    const end = (event: PointerEvent): void => {
        if (event.pointerId !== pointer) {
            return;
        }

        over.abort();
        clearTimeout(timer);

        if (event.type === "pointercancel") {
            delete button.dataset.pressed;
            return;
        }

        if (downAt === null) {
            down();
        }

        const left = Math.max(0, DOWN - (performance.now() - (downAt ?? 0)));

        seen = new Promise((resolve) => {
            releases.set(
                button,
                setTimeout(() => {
                    delete button.dataset.pressed;
                    resolve();
                }, left),
            );
            // A second press of the same button takes over its release.
            setTimeout(resolve, left);
        });
    };

    document.addEventListener("pointerup", end, listen);
    document.addEventListener("pointercancel", end, listen);
}

/**
 * Marks the button under a finger with `data-pressed` at the touch. `:active` alone comes late on Android and never
 * for a quick tap.
 */
export function watchPresses(): void {
    document.addEventListener(
        "pointerdown",
        (event) => {
            const button = event.target instanceof Element && event.target.closest<HTMLElement>("button");

            if (button && event.button === 0 && !button.matches(":disabled")) {
                press(button, event.pointerId);
            }
        },
        true,
    );
}

/** Once the last press has been seen. At once when it was a key or a screen reader. */
export function pressSeen(): Promise<void> {
    return seen;
}
