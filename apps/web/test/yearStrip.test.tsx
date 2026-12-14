import { cleanup, render } from "@solidjs/testing-library";
import { type CalendarDay, yearWeeks } from "@spidrun/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import YearStrip from "../src/components/YearStrip/YearStrip";

afterEach(cleanup);

describe("YearStrip", () => {
    it("shades alternate months apart", () => {
        const weeks: CalendarDay[][] = yearWeeks(new Map(), [], new Set(), "2026-12-14");
        const { container } = render(() => <YearStrip weeks={weeks} onPickWeek={vi.fn()} />);
        const shaded = (day: string) =>
            container.querySelector(`[data-year-day="${day}"]`)?.hasAttribute("data-month-alt");

        expect(shaded("2026-11-30")).not.toBe(shaded("2026-12-01"));
        expect(shaded("2026-12-01")).toBe(shaded("2026-12-14"));
        expect(shaded("2026-10-31")).toBe(shaded("2026-12-01"));
    });

    it("draws nothing for the days of this week still to come", () => {
        // 2026-12-15 is a Tuesday.
        const weeks = yearWeeks(new Map(), [], new Set(), "2026-12-15");
        const { container } = render(() => <YearStrip weeks={weeks} onPickWeek={vi.fn()} />);

        expect(container.querySelector('[data-year-day="2026-12-15"]')).not.toBeNull();
        expect(container.querySelector('[data-year-day="2026-12-16"]')).toBeNull();
        expect(container.querySelector('[data-year-day="2026-12-20"]')).toBeNull();
    });
});
