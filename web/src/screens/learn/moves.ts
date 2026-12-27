import { isCalm } from "../../lib/motion";

/** Lights up a stop out of nothing. */
export function appear(el: HTMLElement, delay: number): void {
    if (!isCalm()) {
        el.animate(
            [
                { opacity: 0, transform: "scale(0.5)" },
                { opacity: 1, transform: "scale(1.14)", offset: 0.55 },
                { opacity: 1, transform: "none" },
            ],
            { duration: 380, delay, fill: "backwards", easing: "ease-out" },
        );
    }
}

/** A small jump on the spot. */
export function cheer(el: HTMLElement, delay: number): void {
    if (!isCalm()) {
        el.animate(
            [
                { transform: "none", easing: "cubic-bezier(0.4, 0, 0.6, 1)" },
                { transform: "scale(1.04, 0.95)", offset: 0.2, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
                {
                    transform: "translateY(-11px) scale(0.99, 1.02)",
                    offset: 0.52,
                    easing: "cubic-bezier(0.6, 0, 0.8, 0.4)",
                },
                { transform: "scale(1.03, 0.97)", offset: 0.82, easing: "ease-out" },
                { transform: "none" },
            ],
            { duration: 520, delay },
        );
    }
}

const FALL = 260;

/** The goal's flag falls into its slot, and the stone gives way a little. `el` is the stop with both. */
export function plant(el: HTMLElement): void {
    if (isCalm()) {
        return;
    }

    el.querySelector("[data-flag]")?.animate(
        [
            {
                opacity: 0,
                transform: "translateY(-46px) scale(1.7)",
                easing: "cubic-bezier(0.5, 0, 0.9, 0.5)",
            },
            { opacity: 1, offset: 0.2 },
            { transform: "none", offset: 0.5, easing: "ease-out" },
            { transform: "scale(1.16, 0.88)", offset: 0.62, easing: "ease-in-out" },
            { transform: "scale(0.97, 1.03)", offset: 0.82, easing: "ease-in-out" },
            { opacity: 1, transform: "none" },
        ],
        { duration: 2 * FALL },
    );
    el.animate(
        [
            { transform: "none", easing: "ease-out" },
            { transform: "translateY(5px) scale(1.05, 0.93)", offset: 0.25, easing: "ease-in-out" },
            { transform: "translateY(-4px) scale(0.98, 1.03)", offset: 0.6, easing: "ease-in-out" },
            { transform: "none" },
        ],
        { duration: 460, delay: FALL },
    );
}

const READY = 220;
const LAND = 320;

/** When Rho leaves the ground, how long he is in the air, and when he stands again, for a leap that far. In ms. */
export function leapTimes(far: number): { ready: number; air: number; all: number } {
    const air = Math.min(980, 460 + far * 1.5);

    return { ready: READY, air, all: READY + air + LAND };
}

/** Brings Rho here from `x`, `y` away: he crouches, leaps in an arc and lands. Longer ways take longer. */
export function leap(el: HTMLElement, x: number, y: number): void {
    const body = el.firstElementChild;

    if (isCalm() || !body) {
        return;
    }

    const far = Math.hypot(x, y);
    const { air, all } = leapTimes(far);
    const high = Math.min(120, 38 + far * 0.22);
    const at = (ms: number): number => ms / all;
    const arc = Array.from({ length: 21 }, (_, i): Keyframe => {
        const t = i / 20;
        const up = 4 * high * t * (1 - t);

        return {
            transform: `translate(${x * (1 - t)}px, ${y * (1 - t) - up}px)`,
            offset: at(READY + air * t),
        };
    });

    el.animate([{ ...arc[0], offset: 0 }, ...arc, { transform: "none", offset: 1 }], { duration: all });
    body.animate(
        [
            { transform: "none", offset: 0, easing: "ease-out" },
            { transform: "scale(1.07, 0.9)", offset: at(READY * 0.75), easing: "ease-in" },
            { transform: "scale(0.96, 1.05)", offset: at(READY + air * 0.15), easing: "ease-in-out" },
            { transform: "none", offset: at(READY + air * 0.6), easing: "ease-in" },
            { transform: "scale(0.98, 1.03)", offset: at(READY + air), easing: "ease-out" },
            { transform: "scale(1.07, 0.92)", offset: at(READY + air + LAND * 0.3), easing: "ease-in-out" },
            { transform: "none", offset: 1 },
        ],
        { duration: all },
    );
}
