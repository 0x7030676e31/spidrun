import { isCalm } from "../../lib/motion";

/** A finger that moved less than this, in px, only pressed. */
const PRESS = 6;
/** In px per ms, and how long ago it was still moving. */
const FLICK = { speed: 0.35, within: 80 } as const;

interface Parts {
    /** Takes the finger anywhere on it, and has `--open`, `--peek` and `--travel` for its styles. */
    room: HTMLElement;
    panel: HTMLElement;
    /** The top of the panel, all that shows while it's closed. */
    grip: HTMLElement;
    list: HTMLElement;
    onOpen: (open: boolean) => void;
}

interface Drag {
    y: number;
    from: number;
    last: number;
    at: number;
    speed: number;
    inList: boolean;
}

/** Lets a panel be pulled up by a finger or the mouse from anywhere on the screen. Returns how to open or close it. */
export function pullUp({ room, panel, grip, list, onOpen }: Parts): (open: boolean) => void {
    let open = 0;
    let drag: Drag | null = null;
    let hasMoved = false;

    const travel = (): number => Math.max(1, panel.offsetHeight - grip.offsetHeight);
    const set = (to: number): void => {
        open = to;
        room.style.setProperty("--open", String(to));
    };
    const rest = (isUp: boolean): void => {
        set(isUp ? 1 : 0);
        onOpen(isUp);

        if (!isUp) {
            list.scrollTo({ top: 0, behavior: isCalm() ? "instant" : "smooth" });
        }
    };

    const start = (y: number, on: EventTarget | null): void => {
        hasMoved = false;
        drag = {
            y,
            from: open,
            last: y,
            at: performance.now(),
            speed: 0,
            inList: on instanceof Node && list.contains(on),
        };
    };

    /** True when the move belongs to the panel and not to the list in it. */
    const move = (y: number): boolean => {
        if (!drag) {
            return false;
        }

        if (!hasMoved) {
            const up = drag.y - y;

            if (Math.abs(up) < PRESS) {
                return false;
            }

            if (drag.inList && open === 1 && (up > 0 || list.scrollTop > 0)) {
                drag = null;
                return false;
            }

            hasMoved = true;
            drag.y = y;
            room.dataset.held = "";
        }

        const now = performance.now();
        drag.speed = (drag.last - y) / Math.max(1, now - drag.at);
        drag.last = y;
        drag.at = now;
        set(Math.min(1, Math.max(0, drag.from + (drag.y - y) / travel())));

        return true;
    };

    const end = (): void => {
        const held = drag;
        drag = null;

        if (!held || !hasMoved) {
            return;
        }

        delete room.dataset.held;
        // A flick decides by its direction, a slow pull by how far it got.
        const isFlick = Math.abs(held.speed) > FLICK.speed && performance.now() - held.at < FLICK.within;
        rest(isFlick ? held.speed > 0 : open > (held.from > 0 ? 0.75 : 0.25));
    };

    room.addEventListener("touchstart", ({ touches, target }) => {
        const [touch] = touches;

        if (touch && touches.length === 1) {
            start(touch.clientY, target);
        }
    });
    room.addEventListener(
        "touchmove",
        (event) => {
            const [touch] = event.touches;

            if (touch && move(touch.clientY) && event.cancelable) {
                event.preventDefault();
            }
        },
        { passive: false },
    );
    room.addEventListener("touchend", end);
    room.addEventListener("touchcancel", end);

    room.addEventListener("pointerdown", ({ pointerType, clientY, target }) => {
        if (pointerType === "mouse") {
            start(clientY, target);
        }
    });
    room.addEventListener("pointermove", ({ pointerType, clientY }) => {
        if (pointerType === "mouse") {
            move(clientY);
        }
    });

    for (const type of ["pointerup", "pointerleave"] as const) {
        room.addEventListener(type, ({ pointerType }) => pointerType === "mouse" && end());
    }

    // Letting go over a chunk after a pull isn't a press of it.
    room.addEventListener(
        "click",
        (event) => {
            if (hasMoved) {
                event.stopPropagation();
                event.preventDefault();
                hasMoved = false;
            }
        },
        true,
    );

    const size = (): void => {
        room.style.setProperty("--peek", `${grip.offsetHeight}px`);
        room.style.setProperty("--travel", `${travel()}px`);
    };
    // It goes with the panel.
    new ResizeObserver(size).observe(panel);
    size();

    return rest;
}
