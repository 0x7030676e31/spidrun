const SWIPE_PX = 48;
/** A swipe must be this much more sideways than up or down; anything steeper is a scroll. */
const SIDEWAYS_RATIO = 1.5;

interface SwipeHandlers {
    onPointerDown(event: PointerEvent): void;
    onPointerUp(event: PointerEvent): void;
    onPointerCancel(): void;
}

/** Pointer handlers that turn a sideways swipe into next (leftwards) or previous (rightwards). */
export function swipeHandlers(o: { onNext(): void; onPrevious(): void }): SwipeHandlers {
    let from: { x: number; y: number } | null = null;

    return {
        onPointerDown(event) {
            from = { x: event.clientX, y: event.clientY };
        },
        onPointerUp(event) {
            if (from === null) {
                return;
            }

            const dx = event.clientX - from.x;
            const dy = event.clientY - from.y;
            from = null;

            if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < SIDEWAYS_RATIO * Math.abs(dy)) {
                return;
            }

            if (dx < 0) {
                o.onNext();
            } else {
                o.onPrevious();
            }
        },
        onPointerCancel() {
            from = null;
        },
    };
}
