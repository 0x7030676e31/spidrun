import { expect, test } from "vitest";

import { lightAt } from "../src/screens/share/light";

const reach = Array.from({ length: 110 }, (_, i) => i * 10);

test("the light fades outward and never gets brighter again", () => {
    for (const progress of [0, 0.3, 0.62, 1]) {
        const all = reach.map((far) => lightAt(far, progress));

        expect(all).toEqual([...all].sort((a, b) => b - a));
        expect(all.at(-1)).toBe(0);
    }
});

test("every digit more is a little more light, without steps", () => {
    const sums = Array.from({ length: 101 }, (_, i) =>
        reach.reduce((sum, far) => sum + lightAt(far, i / 100), 0),
    );
    const steps = sums.slice(1).map((sum, i) => sum - (sums[i] ?? 0));

    expect(Math.min(...steps)).toBeGreaterThan(0);
    expect(Math.max(...steps)).toBeLessThan((sums.at(-1) ?? 0) / 40);
});
