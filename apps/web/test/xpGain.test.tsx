import { cleanup, render, screen } from "@solidjs/testing-library";
import { levelGain } from "@spidrun/core";
import { createSignal } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import XpGain from "../src/components/XpGain/XpGain";
import type { Feedback } from "../src/lib/feedback";

function stubMotion(reduce: boolean): void {
    vi.stubGlobal("matchMedia", (query: string) => ({
        matches: reduce && query.includes("reduce"),
        media: query,
    }));
}

function stubFeedback(): Feedback {
    return {
        key: vi.fn(),
        lifeLost: vi.fn(),
        milestone: vi.fn(),
        runEnded: vi.fn(),
        streak: vi.fn(),
        tick: vi.fn(),
        stamp: vi.fn(),
        fanfare: vi.fn(),
        step: vi.fn(),
        toggle: vi.fn(),
        tab: vi.fn(),
    };
}

const bar = (): HTMLElement => screen.getByRole("progressbar", { name: "Level progress" });
const level = (): string => screen.getByTestId("level").textContent ?? "";

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe("XpGain", () => {
    it("shows where the run left the level at once with reduced motion", () => {
        stubMotion(true);
        render(() => <XpGain gain={levelGain(90, 130)} start />);

        expect(screen.getByText("+130 XP")).toBeTruthy();
        expect(level()).toBe("Level 3");
        expect(bar().getAttribute("aria-valuenow")).toBe("8");
        expect(bar().getAttribute("aria-valuemax")).toBe("124");
        expect(screen.getByText("Level up!")).toBeTruthy();
        expect(screen.getByText("+20 decimals")).toBeTruthy();
    });

    it("says nothing about levels when the run stayed in one", () => {
        stubMotion(true);
        render(() => <XpGain gain={levelGain(30, 50)} start />);

        expect(screen.getByText("+50 XP")).toBeTruthy();
        expect(level()).toBe("Level 1");
        expect(screen.queryByText("Level up!")).toBeNull();
        expect(screen.queryByText(/decimals/)).toBeNull();
    });

    it("waits for its turn, then fills the bar level by level with a stamp for each", () => {
        stubMotion(false);
        const feedback = stubFeedback();
        const [start, setStart] = createSignal(false);
        render(() => <XpGain gain={levelGain(90, 130)} start={start()} feedback={feedback} />);

        vi.advanceTimersByTime(5000);

        expect(level()).toBe("Level 1");
        expect(bar().getAttribute("aria-valuenow")).toBe("90");
        expect(screen.queryByText("Level up!")).toBeNull();

        setStart(true);
        vi.advanceTimersByTime(5000);

        expect(level()).toBe("Level 3");
        expect(bar().getAttribute("aria-valuenow")).toBe("8");
        expect(screen.getByText("Level up!")).toBeTruthy();
        expect(feedback.stamp).toHaveBeenCalledTimes(2);
        expect(feedback.fanfare).not.toHaveBeenCalled();
    });

    it("plays at most three level-ups however many the run made", () => {
        stubMotion(false);
        const feedback = stubFeedback();
        render(() => <XpGain gain={levelGain(0, 1000)} start feedback={feedback} />);

        vi.advanceTimersByTime(10_000);

        expect(level()).toBe("Level 8");
        expect(feedback.stamp).toHaveBeenCalledTimes(3);
    });

    it("uses the cut animation when a run crosses a hundred", () => {
        stubMotion(false);
        const before = Array.from({ length: 99 }, (_, i) => 100 + 12 * i).reduce((a, b) => a + b, 0) - 1;
        const { container } = render(() => <XpGain gain={levelGain(before, 2)} start />);

        vi.advanceTimersByTime(600);

        expect(container.querySelector("[data-badge-up]")?.getAttribute("data-badge-up")).toBe("cut");
    });

    it("cheers a rank up with the new badge", () => {
        stubMotion(false);
        const feedback = stubFeedback();
        render(() => <XpGain gain={levelGain(1330, 5)} start feedback={feedback} />);

        vi.advanceTimersByTime(5000);

        expect(screen.getByText("Rank up!")).toBeTruthy();
        expect(screen.getByText("+100 decimals")).toBeTruthy();
        expect(feedback.fanfare).toHaveBeenCalledTimes(1);
    });
});
