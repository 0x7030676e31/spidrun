import { expect, test } from "vitest";

import { digitsIn, progressOf } from "../src/screens/share/progress";

test("days, levels and medals have a scale of their own", () => {
    expect(progressOf({ kind: "streak", days: 365 })).toBeCloseTo(1);
    expect(progressOf({ kind: "level", level: 1000 })).toBe(1);
    expect(progressOf({ kind: "medal", medal: "crown", chunks: 1 })).toBe(1);
    expect(progressOf({ kind: "medal", medal: "bronze", chunks: 900 })).toBeLessThan(0.2);
});

test("what someone learned counts until there is a run", () => {
    const me = { kind: "me", learned: 400, level: 3, streak: 0 } as const;

    expect(digitsIn({ ...me, best: 0 })).toBe(400);
    expect(digitsIn({ ...me, best: 90 })).toBe(90);
    expect(digitsIn({ kind: "streak", days: 3 })).toBeNull();
});
