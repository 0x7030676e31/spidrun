import { expect, test } from "vitest";

import { RING_AWAY, RING_LENGTH, ringPath } from "../src/screens/learn/ring";

/** The button as it is drawn: 70 wide, 65 high, straight for 7.5 px between two half ovals. */
const EDGE = Array.from({ length: 4000 }, (_, i) => {
    const angle = (i * Math.PI) / 2000;
    const up = Math.cos(angle) > 0;

    return {
        x: 35 + 35 * Math.sin(angle),
        y: up ? 28.5 - 28.5 * Math.cos(angle) : 36 - 29 * Math.cos(angle),
    };
}).concat(Array.from({ length: 76 }, (_, i) => [0, 70].map((x) => ({ x, y: 28.5 + i / 10 }))).flat());

const points = (path: string) =>
    path
        .slice(1)
        .split("L")
        .map((pair) => pair.split(" ").map(Number))
        .map(([x = 0, y = 0]) => ({ x, y }));

test("the ring is as far from the button above and below as it is at the sides", () => {
    for (const { x, y } of points(ringPath(0, RING_LENGTH))) {
        const away = Math.min(...EDGE.map((edge) => Math.hypot(edge.x - x, edge.y - y)));

        expect(Math.abs(away - RING_AWAY)).toBeLessThan(0.1);
    }
});

test("a piece of the ring can go on past the top", () => {
    const [first, ...rest] = points(ringPath(RING_LENGTH - 5, RING_LENGTH + 5));

    expect(first?.x).toBeLessThan(35);
    expect(rest.at(-1)?.x).toBeGreaterThan(35);
    expect(Math.abs((first?.x ?? 0) + (rest.at(-1)?.x ?? 0) - 70)).toBeLessThan(0.1);
});
