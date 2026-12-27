const query = window.matchMedia("(prefers-reduced-motion: reduce)");

/** The player asked their device for less motion. */
export function isCalm(): boolean {
    return query.matches;
}

/** Pages whose player didn't want to wait. */
const hurried = new WeakSet<Element>();

export const EASE_OUT = "cubic-bezier(0.2, 0.7, 0.3, 1)";

/** Brings something in from nearby. Does nothing for a player who asked for less motion. */
export function comeIn(el: Element, delay = 0, from = "translateY(14px)", ms = 420): void {
    const page = el.closest("main");

    if (!isCalm() && !(page && hurried.has(page))) {
        el.animate(
            [
                { opacity: 0, transform: from },
                { opacity: 1, transform: "none" },
            ],
            {
                duration: ms,
                delay,
                fill: "backwards",
                easing: EASE_OUT,
            },
        );
    }
}

/** Brings in the rows of a list one after another: all that can be seen of it, and none that can't. */
export function rowsIn(
    list: Element,
    rows: Iterable<Element>,
    delay: number,
    step: number,
    ms: number,
): number {
    const { bottom } = list.getBoundingClientRect();
    const seen = [...rows].filter((row) => row.getBoundingClientRect().top < bottom);

    for (const [i, row] of seen.entries()) {
        comeIn(row, delay + step * i, "translateY(14px)", ms);
    }

    return seen.length;
}

/** The screen goes, before the next one comes in its place. Call what it returns once that has happened. */
export async function goAway(screen: Element): Promise<() => void> {
    if (isCalm()) {
        return () => {};
    }

    const going = screen.animate({ opacity: [1, 0] }, { duration: 80, fill: "forwards", easing: "ease-in" });
    await going.finished;

    return () => going.cancel();
}

export function wait(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, isCalm() ? 0 : ms));
}

/**
 * Everything on the page that is still coming in is there at once, and so is what comes later. What only changes, like a
 * bar that fills, keeps its pace: the number next to it does too.
 */
export function finishEntrances(): void {
    const page = document.querySelector("main");

    if (!page) {
        return;
    }

    hurried.add(page);

    for (const animation of page.getAnimations({ subtree: true })) {
        const timing = animation.effect?.getComputedTiming();

        if (
            !(animation instanceof CSSTransition) &&
            timing &&
            timing.iterations !== Infinity &&
            timing.endTime !== Infinity
        ) {
            animation.finish();
        }
    }
}
