import { levelAt, xpToReach } from "@spidrun/core";
import { describe, expect, test } from "vitest";

import { roadOf, WIDTH } from "../src/screens/profile/road";

const at = (level: number, more = 0) => roadOf(levelAt(xpToReach(level) + more));

describe("the level road", () => {
    test("starts at level 1 and ends at the second gate ahead", () => {
        const levels = at(8).stops.map(({ level }) => level);

        expect(levels.slice(0, 3)).toEqual([1, 10, 20]);
        expect(levels.slice(-2)).toEqual([100, 200]);
        expect(at(100).stops.at(-1)?.level).toBe(300);
        expect(at(99).stops.at(-1)?.level).toBe(200);
    });

    test("says what is reached, what is next and what is only ahead", () => {
        const states = at(20).stops.map(({ level, state }) => [level, state]);

        expect(states.slice(0, 5)).toEqual([
            [1, "reached"],
            [10, "reached"],
            [20, "reached"],
            [30, "next"],
            [40, "ahead"],
        ]);
    });

    test("climbs with every level and never stands on a gem", () => {
        let before = Number.POSITIVE_INFINITY;

        for (let level = 1; level <= 230; level++) {
            const { here, stops, height } = at(level);
            const up = height - here.y;

            for (const stop of stops) {
                const radius = stop.isGate ? 58 : 33;
                expect(Math.hypot(stop.x - here.x, stop.y - here.y), `level ${level}`).toBeGreaterThan(
                    radius,
                );
            }

            expect(here.x).toBeGreaterThan(0);
            expect(here.x).toBeLessThan(WIDTH);
            expect(level === 1 || up > before, `level ${level}`).toBe(true);
            before = up;
        }
    });

    test("moves with the XP inside a level too", () => {
        expect(at(12, 300).here.y).toBeLessThan(at(12).here.y);
    });
});
