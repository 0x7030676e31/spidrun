/** The outline of a chunk's button in px: half an oval, straight sides, half an oval. */
const WIDTH = 70;
const TOP_HALF = 28.5;
const SIDE = 7.5;
const BOTTOM_HALF = 29;

/** From that outline to the middle of the ring's line. */
export const RING_AWAY = 8.5;
const STEPS = 48;

interface Point {
    x: number;
    y: number;
    /** Along the ring from its top, in px. */
    at: number;
}

/** The point next to the oval at `angle`, clockwise from the top, straight away from its edge. */
function beside(angle: number, half: number, middle: number): { x: number; y: number } {
    const a = WIDTH / 2;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const away = RING_AWAY / Math.hypot(half * sin, a * cos);

    return { x: a + a * sin + away * half * sin, y: middle - half * cos - away * a * cos };
}

function outline(): Point[] {
    const turn = (step: number): number => (step * Math.PI) / (2 * STEPS);
    const right = [
        ...Array.from({ length: STEPS + 1 }, (_, i) => beside(turn(i), TOP_HALF, TOP_HALF)),
        ...Array.from({ length: STEPS + 1 }, (_, i) => beside(turn(STEPS + i), BOTTOM_HALF, TOP_HALF + SIDE)),
    ];
    const left = right.slice(1, -1).reverse();
    let at = 0;
    let last = right[0] ?? { x: 0, y: 0 };

    return [...right, ...left.map(({ x, y }) => ({ x: WIDTH - x, y })), ...right.slice(0, 1)].map((point) => {
        at += Math.hypot(point.x - last.x, point.y - last.y);
        last = point;

        return { ...point, at };
    });
}

const POINTS = outline();
export const RING_LENGTH = POINTS.at(-1)?.at ?? 0;

function pointAt(at: number): { x: number; y: number } {
    const i = Math.max(
        1,
        POINTS.findIndex((point) => point.at >= at),
    );
    const [a, b] = [POINTS[i - 1], POINTS[i]];

    if (!a || !b) {
        return { x: 0, y: 0 };
    }

    const part = (at - a.at) / (b.at - a.at);

    return { x: a.x + part * (b.x - a.x), y: a.y + part * (b.y - a.y) };
}

/** The ring from `from` to `to`, in px from its top. `to` may go on past the top. */
export function ringPath(from: number, to: number): string {
    const between = POINTS.filter(({ at }) => at > from && at < to);
    const past = to > RING_LENGTH ? POINTS.filter(({ at }) => at > 0 && at < to - RING_LENGTH) : [];
    const end = pointAt(to > RING_LENGTH ? to - RING_LENGTH : to);

    return `M${[pointAt(from), ...between, ...past, end]
        .map(({ x, y }) => `${x.toFixed(2)} ${y.toFixed(2)}`)
        .join("L")}`;
}
