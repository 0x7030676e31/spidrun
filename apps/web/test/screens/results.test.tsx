import { cleanup, fireEvent, screen } from "@solidjs/testing-library";
import { levelGain, type RunRecord } from "@spidrun/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { STAGE_REST_MS } from "../../src/components/Reveal/Reveal";
import type { Feedback } from "../../src/lib/feedback";
import Results from "../../src/screens/Results";
import { renderWithAppState } from "../support/testAppState";

const NOW = new Date(2026, 11, 11, 12);

function record(overrides: Partial<RunRecord> = {}): RunRecord {
    return {
        mode: "ranked",
        inputStyle: "classic",
        startDigit: 1,
        endPos: 40,
        digits: 40,
        livesLeft: 1,
        durationMs: 20_000,
        splits: [5000, 10_000],
        mistakes: [41],
        chunkTarget: null,
        threshold: 30,
        challengePassed: null,
        localDay: "2026-12-11",
        createdAt: NOW.getTime(),
        ...overrides,
    };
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

function stubMotion(reduce: boolean): void {
    vi.stubGlobal("matchMedia", (query: string) => ({
        matches: reduce && query.includes("reduce"),
        media: query,
    }));
}

function renderResults(
    run: RunRecord,
    pbBefore: RunRecord | null = null,
    goal: number | null = null,
    earlier: RunRecord[] = [],
) {
    const feedback = stubFeedback();
    const onContinue = vi.fn();
    const view = renderWithAppState(
        () => (
            <Results
                record={run}
                pbBefore={pbBefore}
                bestSegmentsBefore={[]}
                doneBefore={earlier.length > 0}
                gain={levelGain(0, run.digits)}
                feedback={feedback}
                onContinue={onContinue}
            />
        ),
        { now: NOW, profile: { goal }, runs: earlier },
    );
    const shown = (result: string) =>
        view.container
            .querySelector(`[data-result="${result}"]`)
            ?.closest("[data-stage]")
            ?.hasAttribute("data-played") ?? false;

    return { ...view, feedback, onContinue, shown };
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe("Ranked results", () => {
    it("reveals the count, then today's target, then the best, then the goal", () => {
        stubMotion(false);
        const { shown } = renderResults(record(), record({ digits: 60, createdAt: 1 }), 100);

        expect(shown("digits")).toBe(true);
        expect(shown("target")).toBe(false);

        vi.advanceTimersByTime(1000 + STAGE_REST_MS);

        expect(shown("target")).toBe(true);
        expect(shown("best")).toBe(false);

        vi.advanceTimersByTime(800 + STAGE_REST_MS);

        expect(shown("best")).toBe(true);
        expect(shown("goal")).toBe(false);

        vi.advanceTimersByTime(800 + STAGE_REST_MS);

        expect(shown("goal")).toBe(true);

        vi.advanceTimersByTime(2000);

        expect(shown("duration")).toBe(true);
        expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
    });

    it("stamps today done when this run reached the target", () => {
        stubMotion(false);
        const { container, feedback } = renderResults(record());

        vi.advanceTimersByTime(5000);

        expect(container.querySelector('[data-result="today-done"]')).not.toBeNull();
        expect(container.querySelector('[data-result="streak-lit"]')).not.toBeNull();
        expect(feedback.stamp).toHaveBeenCalledTimes(1);
        expect(screen.getByText("Today's target 30")).toBeTruthy();
    });

    it("plays the fanfare and shows New best! for a new best", () => {
        stubMotion(false);
        const { feedback } = renderResults(record(), record({ digits: 20, createdAt: 1 }));

        vi.advanceTimersByTime(5000);

        expect(screen.getByText("New best!")).toBeTruthy();
        expect(feedback.fanfare).toHaveBeenCalledTimes(1);
    });

    it("has Rho cheer for a new best and smile otherwise", () => {
        stubMotion(false);
        const best = renderResults(record(), record({ digits: 20, createdAt: 1 }));

        expect(best.container.querySelector("[data-mood]")?.getAttribute("data-mood")).toBe("cheer");

        cleanup();
        const plain = renderResults(record(), record({ digits: 60, createdAt: 1 }));

        expect(plain.container.querySelector("[data-mood]")?.getAttribute("data-mood")).toBe("happy");
    });

    it("has no lives or accuracy, and keeps the splits collapsed", () => {
        const { container } = renderResults(record());

        expect(container.querySelector('[data-result="lives"]')).toBeNull();
        expect(container.querySelector('[data-result="accuracy"]')).toBeNull();
        expect(screen.queryByText(/accuracy/i)).toBeNull();

        const splits = container.querySelector("details");

        expect(splits?.querySelector("summary")?.textContent).toBe("Splits");
        expect(splits?.open).toBe(false);
    });

    it("opens the splits with a drawn chevron, not the browser's triangle", () => {
        const { container } = renderResults(record());
        const summary = container.querySelector("details summary");

        expect(summary?.querySelector("svg[data-icon='forward']")).not.toBeNull();
        expect(summary?.getAttribute("data-marker")).toBe("icon");
    });

    it("shows everything at once with reduced motion, without sounds", () => {
        const { shown, feedback } = renderResults(record(), null, 100);

        for (const result of ["digits", "target", "best", "goal", "duration"]) {
            expect(shown(result)).toBe(true);
        }

        expect(feedback.tick).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    });

    it("continues on a tap once the reveal is over", () => {
        const { onContinue } = renderResults(record());

        fireEvent.click(screen.getByRole("button", { name: "Continue" }));

        expect(onContinue).toHaveBeenCalledTimes(1);
    });

    it("stamps nothing for a run below the target, even on a day already done", () => {
        stubMotion(false);
        const done = record({ digits: 50, createdAt: 1 });
        const { container, feedback } = renderResults(record({ digits: 10 }), done, null, [done]);

        vi.advanceTimersByTime(5000);

        expect(container.querySelector('[data-result="today-done"]')).toBeNull();
        expect(feedback.stamp).not.toHaveBeenCalled();
    });

    it("leaves the bars empty and silent for a run with no digits", () => {
        stubMotion(false);
        const { container, feedback } = renderResults(record({ digits: 0, endPos: 0 }));

        vi.advanceTimersByTime(5000);

        const best = container.querySelector<HTMLElement>('[data-result="best"] [role="progressbar"]');

        expect(best?.style.getPropertyValue("--fill")).toBe("0");
        expect(screen.queryByText("First best")).toBeNull();
        expect(feedback.tick).not.toHaveBeenCalled();
    });
});
