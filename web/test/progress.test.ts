import { expect, test } from "vitest";

import { progressOf } from "../src/screens/share/progress";

const run = (digits: number) => progressOf({ kind: "run", digits, mode: "ranked", isBest: true });

test("more digits never look like less, and none leave the scale", () => {
    const all = [0, 1, 10, 57, 412, 2300, 50_000, 100_000, 250_000].map(run);

    expect(all).toEqual([...all].sort((a, b) => a - b));
    expect(all[0]).toBe(0);
    expect(all.at(-1)).toBe(1);
});

test("days, levels and medals have a scale of their own", () => {
    expect(progressOf({ kind: "streak", days: 365 })).toBeCloseTo(1);
    expect(progressOf({ kind: "level", level: 1000 })).toBe(1);
    expect(progressOf({ kind: "medal", medal: "crown", chunks: 1 })).toBe(1);
    expect(progressOf({ kind: "medal", medal: "bronze", chunks: 900 })).toBeLessThan(0.2);
});

test("what someone learned counts until there is a run", () => {
    const me = { kind: "me", learned: 400, level: 3, streak: 0 } as const;

    expect(progressOf({ ...me, best: 0 })).toBe(run(400));
    expect(progressOf({ ...me, best: 90 })).toBe(run(90));
});
