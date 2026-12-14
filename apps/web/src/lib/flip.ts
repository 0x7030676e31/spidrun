// Matches --ease-settle in tokens.scss.
const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const DURATION_MS = 280;

function canAnimate(): boolean {
    return (
        typeof Element.prototype.animate === "function" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches !== true
    );
}

/**
 * Runs a layout change, then slides every `[data-flip]` element inside root from where it was to where it is now,
 * so content below a block that opens or closes glides instead of jumping. The update must change the DOM synchronously.
 */
export function flip(root: HTMLElement, update: () => void): void {
    if (!canAnimate()) {
        update();
        return;
    }

    const tracked = [...root.querySelectorAll<HTMLElement>("[data-flip]")];
    const before = new Map(tracked.map((element) => [element, element.getBoundingClientRect().top]));

    update();

    for (const [element, top] of before) {
        if (!root.contains(element)) {
            continue;
        }

        const delta = top - element.getBoundingClientRect().top;

        if (Math.abs(delta) < 1) {
            continue;
        }

        element.animate([{ transform: `translateY(${delta}px)` }, { transform: "none" }], {
            duration: DURATION_MS,
            easing: EASE,
        });
    }
}
