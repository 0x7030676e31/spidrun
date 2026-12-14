import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import type { CalendarDay, DayState } from "@spidrun/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import StreakCelebration from "../src/components/StreakCelebration/StreakCelebration";

afterEach(cleanup);

function cell(date: number, state: DayState, today = false): CalendarDay {
    return {
        day: `2026-12-${String(date).padStart(2, "0")}`,
        date,
        state,
        hasRuns: state === "done",
        today,
        challenge: false,
        newBest: false,
        joinLeft: false,
        joinRight: false,
    };
}

// Monday 14 to Sunday 20 December; today is Wednesday.
const WEEK = [
    cell(14, "done"),
    cell(15, "frozen"),
    cell(16, "played", true),
    cell(17, "future"),
    cell(18, "future"),
    cell(19, "future"),
    cell(20, "future"),
];

describe("StreakCelebration", () => {
    it("rolls the count up to the new streak", () => {
        const { container } = render(() => (
            <StreakCelebration streak={12} week={WEEK} onContinue={vi.fn()} />
        ));

        expect(container.querySelector("[data-count-from]")?.textContent).toBe("11");
        expect(container.querySelector("[data-count-to]")?.textContent).toBe("12");
        expect(screen.getByText("day streak")).toBeTruthy();
    });

    it("fills this week up to today, which counts as done", () => {
        const { container } = render(() => (
            <StreakCelebration streak={12} week={WEEK} onContinue={vi.fn()} />
        ));
        const states = [...container.querySelectorAll("[data-week-day]")].map((d) =>
            d.getAttribute("data-state"),
        );

        expect(states).toEqual(["done", "frozen", "done", "future", "future", "future", "future"]);
    });

    it("continues with its one button", () => {
        const onContinue = vi.fn();
        render(() => <StreakCelebration streak={1} week={WEEK} onContinue={onContinue} />);

        fireEvent.click(screen.getByRole("button", { name: "Continue" }));

        expect(onContinue).toHaveBeenCalledTimes(1);
    });

    it("continues on Escape, which Android's back button sends, and keeps the page", () => {
        const onContinue = vi.fn();
        render(() => <StreakCelebration streak={1} week={WEEK} onContinue={onContinue} />);
        const key = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });

        document.body.dispatchEvent(key);

        expect(onContinue).toHaveBeenCalledTimes(1);
        expect(key.defaultPrevented).toBe(true);
    });

    it("reads out the new streak in one go", () => {
        render(() => <StreakCelebration streak={12} week={WEEK} onContinue={vi.fn()} />);

        expect(screen.getByRole("heading", { name: "12 day streak" })).toBeTruthy();
    });
});
