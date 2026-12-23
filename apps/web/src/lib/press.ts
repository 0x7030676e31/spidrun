/** A button stays down at least this long, so a quick tap is seen too. */
const DOWN = 70;
/** Something that scrolls waits this long before it goes down: the finger may be about to scroll. */
const MAYBE_SCROLL = 80;
/** In a list a finger that moved this far may be scrolling it, in px. */
const MOVED = 6;
/** Android gives no click after a touch held about this long, in ms. */
const LONG = 400;
/** A list that scrolled this recently is still moving, in ms. */
const MOVING = 100;
/** A finger this far outside still counts as on the button, in px. */
const NEAR = 14;

const releases = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();
let seen: Promise<void> = Promise.resolve();
let scrolledAt = Number.NEGATIVE_INFINITY;

function scrolls(el: HTMLElement): boolean {
    for (let at = el.parentElement; at !== null; at = at.parentElement) {
        if (at.scrollHeight > at.clientHeight && /auto|scroll/.test(getComputedStyle(at).overflowY)) {
            return true;
        }
    }

    return false;
}

function goDown(button: HTMLElement): void {
    clearTimeout(releases.get(button));
    button.dataset.pressed = "";
}

/** Lets it spring back in `ms`. */
function comeUp(button: HTMLElement, ms: number): void {
    clearTimeout(releases.get(button));

    if (ms <= 0) {
        delete button.dataset.pressed;
        return;
    }

    releases.set(
        button,
        setTimeout(() => delete button.dataset.pressed, ms),
    );
    seen = new Promise((resolve) => setTimeout(resolve, ms));
}

function canClick(button: HTMLElement): boolean {
    return button.isConnected && !button.matches(":disabled, [inert] *");
}

function press(button: HTMLElement, start: PointerEvent, touched: Element): void {
    const over = new AbortController();
    const listen = { signal: over.signal, capture: true };
    const isTouch = start.pointerType === "touch";
    const inList = scrolls(button);
    const touchedAt = performance.now();
    const isMoving = touchedAt - scrolledAt < MOVING;
    const box = button.getBoundingClientRect();
    let downAt: number | null = null;

    const isOn = ({ clientX, clientY }: { clientX: number; clientY: number }): boolean =>
        clientX > box.left - NEAR &&
        clientX < box.right + NEAR &&
        clientY > box.top - NEAR &&
        clientY < box.bottom + NEAR;

    const down = (): void => {
        downAt ??= performance.now();
        goDown(button);
    };
    const timer = inList ? setTimeout(down, MAYBE_SCROLL) : void down();

    const stop = (): void => {
        over.abort();
        clearTimeout(timer);
    };

    const follow = (at: { clientX: number; clientY: number }): void => {
        if (downAt !== null) {
            if (isOn(at)) {
                goDown(button);
            } else {
                comeUp(button, 0);
            }
        }
    };

    const lift = (at: { clientX: number; clientY: number }): boolean => {
        stop();

        if (!isOn(at)) {
            comeUp(button, 0);
            return false;
        }

        down();
        comeUp(button, DOWN - (performance.now() - (downAt ?? 0)));

        return true;
    };

    const drop = (): void => {
        stop();
        comeUp(button, 0);
    };

    if (!isTouch) {
        document.addEventListener("pointermove", (event) => follow(event), listen);
        document.addEventListener("pointerup", (event) => lift(event), listen);
        document.addEventListener("pointercancel", drop, listen);
        return;
    }

    // Touch events go on after Android has taken the pointer away, which it does as soon as a finger slides a little.
    // They stay with what was touched, also when that is gone from the page.
    touched.addEventListener(
        "touchmove",
        (event) => {
            const [finger] = (event as TouchEvent).targetTouches;

            if (!finger) {
                return;
            }

            if (
                inList &&
                Math.hypot(finger.clientX - start.clientX, finger.clientY - start.clientY) > MOVED
            ) {
                clearTimeout(timer);
            }

            follow(finger);
        },
        { ...listen, passive: true },
    );
    touched.addEventListener(
        "touchend",
        (event) => {
            const [finger] = (event as TouchEvent).changedTouches;

            // A list decides itself about a tap, which may only have stopped its scrolling.
            const isTheirs = inList && (isMoving || performance.now() - touchedAt < LONG);

            // Keys have acted at the touch already.
            if (!finger || !lift(finger) || isTheirs || start.defaultPrevented || !canClick(button)) {
                return;
            }

            // The browser's own click comes later, and never after a finger that slid.
            if (event.cancelable) {
                event.preventDefault();
            }

            const { clientX, clientY } = finger;
            button.dispatchEvent(
                new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX, clientY }),
            );
        },
        { ...listen, passive: false },
    );
    touched.addEventListener("touchcancel", drop, listen);
    document.addEventListener(
        "pointercancel",
        (event) => {
            if (inList && event.pointerId === start.pointerId) {
                drop();
            }
        },
        listen,
    );
}

/**
 * Marks the button under a finger with `data-pressed` for exactly as long as it is held, and clicks it at the lift.
 * `:active` can't do that on Android: it comes late, stays on after the lift, and is never there for a quick tap.
 */
export function watchPresses(): void {
    document.addEventListener(
        "scroll",
        () => {
            scrolledAt = performance.now();
        },
        { capture: true, passive: true },
    );
    document.addEventListener(
        "pointerdown",
        (event) => {
            const touched = event.target;
            const button = touched instanceof Element && touched.closest<HTMLElement>("button");

            if (button && event.button === 0 && canClick(button)) {
                press(button, event, touched);
            }
        },
        true,
    );

    document.addEventListener("keydown", ({ key, repeat, target }) => {
        if ((key === "Enter" || key === " ") && !repeat && target instanceof HTMLButtonElement) {
            goDown(target);
            comeUp(target, DOWN);
        }
    });
}

/** Once the last press has been seen. At once when it was held long enough. */
export function pressSeen(): Promise<void> {
    return seen;
}
