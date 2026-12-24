import { describe, expect, test } from "vitest";

import { addMonths, daysOf, shortDate, weekdayName, weekOf } from "../src/lib/calendar";
import { heightOf, marksOf, scaleOf } from "../src/screens/stats/scale";
import { caption, hours, sumOf, whyNot } from "../src/screens/stats/words";

describe("the calendar", () => {
    test("weeks start on Monday and run over the end of a month", () => {
        expect(weekdayName("2026-12-23")).toBe("Wednesday");
        expect(weekdayName("2019-06-30")).toBe("Sunday");
        expect(weekOf("2026-12-31")).toEqual([
            "2026-12-28",
            "2026-12-29",
            "2026-12-30",
            "2026-12-31",
            "2027-01-01",
            "2027-01-02",
            "2027-01-03",
        ]);
    });

    test("months", () => {
        expect([addMonths("2026-12", 1), addMonths("2026-01", -1), addMonths("2026-12", -12)]).toEqual([
            "2027-01",
            "2025-12",
            "2025-12",
        ]);
        expect(daysOf("2028-02")).toHaveLength(29);
        expect(daysOf("2026-02").at(-1)).toBe("2026-02-28");
        expect(shortDate("2026-12-03")).toBe("3 Dec");
    });
});

describe("the scale of the chart", () => {
    test("amounts go from zero to a round number", () => {
        expect(scaleOf("distance", [12, 412])).toEqual({ low: 0, top: 500 });
        expect(scaleOf("digits", [1000])).toEqual({ low: 0, top: 1000 });
        expect(scaleOf("digits", [1])).toEqual({ low: 0, top: 2 });
        expect(marksOf("digits", { low: 0, top: 1600 }).map(({ text }) => text)).toEqual(["1,600", "800"]);
    });

    test("rates start just below the lowest", () => {
        expect(scaleOf("accuracy", [93.2, 99])).toEqual({ low: 90, top: 100 });
        expect(scaleOf("accuracy", [71, 99])).toEqual({ low: 70, top: 100 });
        expect(scaleOf("pace", [2.4, 3.1])).toEqual({ low: 2, top: 4 });
        expect(scaleOf("pace", [0.4])).toEqual({ low: 0, top: 1 });
    });

    test("nothing to show still has a scale", () => {
        for (const metric of ["distance", "digits", "pace", "accuracy"] as const) {
            const { low, top } = scaleOf(metric, []);
            expect(top).toBeGreaterThan(low);
        }

        expect(heightOf(95, { low: 90, top: 100 })).toBe(50);
    });
});

describe("words", () => {
    test("compares only when there is something to compare with", () => {
        expect(caption("distance", 30, { now: 412, before: null })).toEqual({ text: "Furthest in 30 days" });
        expect(caption("distance", 30, { now: null, before: 3 })).toEqual({
            text: "No ranked run in the last 30 days",
        });
        expect(caption("distance", 30, { now: 412, before: 312 })).toEqual({
            strong: "100 further",
            text: "than the 30 days before",
        });
        expect(caption("digits", 7, { now: 50, before: 100 }).strong).toBe("50% fewer");
        expect(caption("accuracy", 7, { now: 97.04, before: 97 })).toEqual({
            text: "Same as the 7 days before",
        });
        expect(caption("pace", 365, { now: 3.2, before: 2.7 }).strong).toBe("0.5 faster");
    });

    test("times", () => {
        expect([10_000, 42 * 60_000, 60 * 60_000, 125 * 60_000, 700 * 60_000].map(hours)).toEqual([
            "under a minute",
            "42 min",
            "1 h",
            "2 h 5 min",
            "12 hours",
        ]);
    });

    test("a day", () => {
        expect(sumOf(0, 0, true)).toBe("Nothing yet");
        expect(sumOf(1200, 0, false)).toBe("1,200 digits");
        const played = { runs: [], done: false, record: null };

        expect(whyNot(undefined, "2026-12-01", "2026-12-23", false)).toBeNull();
        expect(whyNot(played, "2026-12-23", "2026-12-23", false)).toBeNull();
        expect(whyNot(played, "2026-12-01", "2026-12-23", false)).toContain("a lesson");
        expect(whyNot(undefined, "2026-12-01", "2026-12-23", true)).toContain("freeze");
    });
});
