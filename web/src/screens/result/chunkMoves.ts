import type { Show } from "../../lib/show";

/** The ring around a chunk draws together into it, in ms. */
const CLOSE = 340;

/** What is around the chunk, if anything, goes into it. */
export async function closeIn(face: Element, show: Show): Promise<void> {
    const around = face.querySelector("[data-extra]");

    if (!around) {
        return;
    }

    if (!show.isFast) {
        around.animate(
            { transform: ["none", "scale(0.7)"], opacity: [1, 0] },
            { duration: CLOSE, easing: "cubic-bezier(0.5, 0, 0.8, 0.5)", fill: "forwards" },
        );
    }

    await show.rest(CLOSE - 40);
}

/** The chunk became something else. */
export function swell(face: Element, most: number): void {
    face.animate(
        [
            { transform: "scale(0.94)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
            { transform: `scale(${most})`, offset: 0.36, easing: "ease-in-out" },
            { transform: "scale(0.98)", offset: 0.72, easing: "ease-in-out" },
            { transform: "none" },
        ],
        { duration: 900 },
    );
}
