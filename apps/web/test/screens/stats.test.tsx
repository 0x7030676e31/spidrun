import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, fireEvent, screen } from "@solidjs/testing-library";
import type { RunRecord } from "@spidrun/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "../../src/App";
import type { Feedback } from "../../src/lib/feedback";
import { renderWithAppState } from "../support/testAppState";

afterEach(() => {
    cleanup();
    localStorage.clear();
});

const NOW = new Date(2026, 11, 13, 12);
const TODAY = "2026-12-13";

function run(overrides: Partial<RunRecord> = {}): RunRecord {
    return {
        mode: "ranked",
        inputStyle: "classic",
        startDigit: 1,
        endPos: 120,
        digits: 120,
        livesLeft: 0,
        durationMs: 40_000,
        splits: [],
        mistakes: [],
        chunkTarget: null,
        threshold: 1,
        challengePassed: null,
        localDay: "2026-12-10",
        createdAt: new Date(2026, 11, 10, 12).getTime(),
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
    };
}

function renderStats(path = "/stats", runs: RunRecord[] = [run(), run({ localDay: TODAY, digits: 50 })]) {
    const history = createMemoryHistory();
    history.set({ value: path, replace: true });

    return renderWithAppState(
        () => (
            <App
                feedback={stubFeedback()}
                router={(props) => <MemoryRouter history={history}>{props.children}</MemoryRouter>}
            />
        ),
        { now: NOW, runs },
    );
}

const points = (container: HTMLElement) => container.querySelectorAll("[data-history-point]");
const radio = (name: string) => screen.getByRole("radio", { name }) as HTMLInputElement;

describe("Stats", () => {
    it("has its own tab", () => {
        renderStats("/");

        expect(screen.getByRole("link", { name: "Stats" }).getAttribute("href")).toBe("/stats");
    });

    it("shows the best run over 30 days by default", () => {
        const { container } = renderStats();

        expect(radio("Best run").checked).toBe(true);
        expect(radio("30 days").checked).toBe(true);
        expect(points(container)).toHaveLength(30);
        expect(container.querySelector("[data-history-line]")).toBeNull();
    });

    it("switches to a year of weeks and remembers it", () => {
        const { container } = renderStats();

        fireEvent.click(radio("1 year"));

        expect(points(container)).toHaveLength(52);
        expect(localStorage.getItem("spidrun:statsRange")).toBe("365");
    });

    it("draws pace as a line and remembers the metric", () => {
        const { container } = renderStats();

        fireEvent.click(radio("Pace"));

        expect(container.querySelector("[data-history-line]")).not.toBeNull();
        expect(localStorage.getItem("spidrun:statsMetric")).toBe("pace");
    });

    it("follows a link's range for one visit and ignores a metric it doesn't know", () => {
        localStorage.setItem("spidrun:statsMetric", "pace");
        const { container } = renderStats("/stats?range=7&metric=bogus");

        expect(points(container)).toHaveLength(7);
        expect(radio("Pace").checked).toBe(true);
        expect(localStorage.getItem("spidrun:statsRange")).toBeNull();
    });

    it("reads out a point's day and value", () => {
        const { container } = renderStats();
        const point = container.querySelector('[data-history-point][data-start="2026-12-10"]');

        expect(point?.getAttribute("data-value")).toBe("120");

        fireEvent.focus(point as Element);
        const readout = container.querySelector("[data-history-readout]")?.textContent ?? "";

        expect(readout).toContain("10 Dec");
        expect(readout).toContain("120");
    });

    it("sums up the range", () => {
        const { container } = renderStats();
        const summary = container.querySelector("[data-stats-summary]")?.textContent ?? "";

        expect(summary).toContain("Days done");
        expect(summary).toContain("/ 30");
        expect(summary).toContain("Time practised");
        expect(summary).toContain("1 min");
    });

    it("invites a first run when there are none", () => {
        const { container } = renderStats("/stats", []);

        expect(screen.getByText("Play a run and your days start filling in.")).toBeTruthy();
        expect(points(container)).toHaveLength(0);
    });
});
