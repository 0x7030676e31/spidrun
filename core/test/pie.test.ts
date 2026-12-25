import { describe, expect, test } from "vitest";

import { overview, PIE, type Run, slicesEaten } from "../src";

const run = (id: string, day: string, earned: Run["earned"]): Run => ({
    id,
    mode: "practice",
    day,
    at: Date.parse(`${day}T12:00:00Z`),
    from: 1,
    to: 500,
    ms: 1000,
    slips: [],
    splits: [],
    goal: null,
    xp: 0,
    coins: 0,
    earned,
    clean: [],
    aided: [],
    bonus: [],
    learned: [],
    checkpoints: [],
});

describe("the pie of Pi Day", () => {
    test("nothing is eaten before the first slice is typed for", () => {
        expect(slicesEaten(0)).toBe(0);
        expect(slicesEaten(39)).toBe(0);
        expect(slicesEaten(40)).toBe(1);
    });

    test("the last slice goes with digit 314, and there is never more than a pie", () => {
        expect(slicesEaten(PIE.digits - 1)).toBe(PIE.slices - 1);
        expect(slicesEaten(PIE.digits)).toBe(PIE.slices);
        expect(slicesEaten(5000)).toBe(PIE.slices);
    });

    test("today counts every digit typed from memory today, in any run", () => {
        const runs = [
            run("a", "2027-03-13", [[1, 300]]),
            run("b", "2027-03-14", [
                [1, 20],
                [26, 30],
            ]),
            run("c", "2027-03-14", [[1, 20]]),
        ];

        expect(overview(runs, "2027-03-14").today.digits).toBe(45);
        expect(overview([], "2027-03-14").today.digits).toBe(0);
    });
});
