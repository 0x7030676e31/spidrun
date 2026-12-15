import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import type { RunRecord } from "@spidrun/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "../../src/App";
import Calendar from "../../src/components/Calendar/Calendar";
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
        step: vi.fn(),
        toggle: vi.fn(),
        tab: vi.fn(),
    };
}

function renderStats(path = "/stats", runs: RunRecord[] = [run(), run({ localDay: TODAY, digits: 50 })]) {
    const history = createMemoryHistory();
    history.set({ value: path, replace: true });

    const view = renderWithAppState(
        () => (
            <App
                feedback={stubFeedback()}
                router={(props) => <MemoryRouter history={history}>{props.children}</MemoryRouter>}
            />
        ),
        { now: NOW, runs },
    );

    return { ...view, history };
}

const points = (container: HTMLElement) => container.querySelectorAll("[data-history-point]");
const radio = (name: string) => screen.getByRole("radio", { name }) as HTMLInputElement;

describe("Stats", () => {
    it("keeps the readout mounted and selected through a touch tap", () => {
        const { container } = renderStats();
        const value = container.querySelector("[data-readout-value]");
        const point = points(container)[29] as Element;
        for (const type of ["pointerenter", "pointerdown", "click", "pointerleave"]) {
            const event = new Event(type, { bubbles: true });
            Object.defineProperty(event, "pointerType", { value: "touch" });
            fireEvent(point, event);
        }
        expect(container.querySelector("[data-readout-value]")).toBe(value);
        expect(value?.textContent).toBe("50");
    });

    it("updates the same day panel with accuracy and ranked pace", () => {
        const { container } = renderStats();
        const pick = (date: string) =>
            fireEvent.click(container.querySelector(`[data-calendar-day="${date}"]`) as Element);
        pick("2026-12-10");
        const panel = container.querySelector("[data-day-detail]");
        expect(panel?.textContent).toContain("3.0/s");
        expect(panel?.textContent).toContain("100%");
        pick(TODAY);
        expect(container.querySelector("[data-day-detail]")).toBe(panel);
    });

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

    it("drops a link's choice without leaving it in the back history", async () => {
        const { container, history } = renderStats("/stats?range=7");

        fireEvent.click(radio("30 days"));
        await waitFor(() => expect(history.get()).toBe("/stats"));
        history.back();

        expect(history.get()).toBe("/stats");
        expect(points(container)).toHaveLength(30);
    });

    it("leads the chart with the value, captioned underneath", () => {
        const { container } = renderStats();
        const readout = container.querySelector("[data-history-readout]");

        expect(readout?.querySelector("[data-readout-value]")?.textContent).toBe("120");
        expect(readout?.querySelector("[data-readout-caption]")?.textContent).toBe("best in 30 days");
    });

    it("dates the axis in four even steps that stay put while a day is picked", () => {
        const { container } = renderStats();
        const dates = () =>
            [...container.querySelectorAll("[data-history-dates] span")].map((label) => label.textContent);

        expect(dates()).toEqual(["14 Nov", "24 Nov", "3 Dec", "13 Dec"]);

        fireEvent.focus(container.querySelector('[data-history-point][data-start="2026-12-10"]') as Element);

        expect(dates()).toEqual(["14 Nov", "24 Nov", "3 Dec", "13 Dec"]);
    });

    it("guides the eye to the picked point on a line", () => {
        const { container } = renderStats();

        fireEvent.click(radio("Pace"));
        fireEvent.focus(container.querySelector('[data-history-point][data-start="2026-12-10"]') as Element);

        expect(container.querySelector("[data-history-guide]")).not.toBeNull();
    });

    it("dots a short stretch of a line so two days don't read as a dash", () => {
        const { container } = renderStats("/stats", [
            run({ localDay: "2026-12-12" }),
            run({ localDay: TODAY }),
        ]);

        fireEvent.click(radio("Pace"));

        expect(container.querySelectorAll("[data-history-dot]")).toHaveLength(2);
    });

    it("marks a lone day on a line so it doesn't vanish", () => {
        const { container } = renderStats();

        fireEvent.click(radio("Pace"));

        expect(container.querySelectorAll("[data-history-dot]").length).toBeGreaterThan(0);
    });

    it("reads out a point's day and value", () => {
        const { container } = renderStats();
        const point = container.querySelector('[data-history-point][data-start="2026-12-10"]');

        expect(point?.getAttribute("data-value")).toBe("120");

        fireEvent.focus(point as Element);
        const readout = container.querySelector("[data-history-readout]")?.textContent ?? "";

        expect(readout).toContain("10 Dec");
        expect(readout).toContain("120");
        expect(readout).toContain("Ranked");
    });

    it("says what's missing on a day without a value", () => {
        const { container } = renderStats();

        fireEvent.focus(container.querySelector('[data-history-point][data-start="2026-12-11"]') as Element);

        expect(container.querySelector("[data-history-readout]")?.textContent).toContain("No runs");
    });

    it("is one tab stop for screen readers, with arrow keys between points", () => {
        const { container } = renderStats();
        const all = [...points(container)];
        const tabbable = all.filter((point) => point.getAttribute("tabindex") === "0");

        expect(container.querySelector('svg[role="group"]')).not.toBeNull();
        expect(tabbable).toHaveLength(1);

        fireEvent.focus(tabbable[0] as Element);
        fireEvent.keyDown(tabbable[0] as Element, { key: "ArrowLeft" });

        expect(container.querySelector("[data-history-readout]")?.textContent).toContain("12 Dec");
    });

    it("sums up the range in one quiet line beside the chart's figure", () => {
        const { container } = renderStats();
        const summary = container.querySelector("[data-history-header] [data-stats-summary]");

        expect(summary?.textContent).toBe("2 runs · 1 min practised");
        expect(summary?.tagName).toBe("P");
    });

    it("invites a first run when there are none", () => {
        const { container } = renderStats("/stats", []);

        expect(screen.getByText("Play a run and your days start filling in.")).toBeTruthy();
        expect(points(container)).toHaveLength(0);
    });
});

describe("Stats calendar", () => {
    const day = (container: HTMLElement, key: string) =>
        container.querySelector(`[data-calendar-day="${key}"]`);

    it("shows this month with done days and today marked", () => {
        const { container } = renderStats();

        expect(container.querySelector("[data-calendar-month]")?.textContent).toBe("December 2026");
        expect(day(container, "2026-12-10")?.getAttribute("data-state")).toBe("done");
        expect(day(container, TODAY)?.hasAttribute("data-today")).toBe(true);
        expect((screen.getByRole("button", { name: "Next month" }) as HTMLButtonElement).disabled).toBe(true);
    });

    it("goes back as far as the first run's month", () => {
        const { container } = renderStats("/stats", [run(), run({ localDay: "2026-11-20" })]);

        fireEvent.click(screen.getByRole("button", { name: "Previous month" }));

        expect(container.querySelector("[data-calendar-month]")?.textContent).toBe("November 2026");
        expect((screen.getByRole("button", { name: "Previous month" }) as HTMLButtonElement).disabled).toBe(
            true,
        );
    });

    it("slides a new month in from the side it came from", () => {
        const { container } = renderStats("/stats", [run(), run({ localDay: "2026-11-20" })]);
        const days = () => container.querySelector("[data-calendar-days]");

        expect(days()?.getAttribute("data-slide")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
        expect(days()?.getAttribute("data-slide")).toBe("prev");

        fireEvent.click(screen.getByRole("button", { name: "Next month" }));
        expect(days()?.getAttribute("data-slide")).toBe("next");
    });

    it("moves one pill between the choices", () => {
        const { container } = renderStats();

        for (const fieldset of container.querySelectorAll("fieldset")) {
            expect(fieldset.querySelectorAll("[data-choice-pill]")).toHaveLength(1);
        }
    });

    it("swipes to the previous month", () => {
        const { container } = renderStats("/stats", [run(), run({ localDay: "2026-11-20" })]);
        const grid = day(container, "2026-12-10")?.parentElement as Element;

        fireEvent.pointerDown(grid, { clientX: 100, clientY: 200, pointerType: "touch" });
        fireEvent.pointerUp(grid, { clientX: 190, clientY: 205, pointerType: "touch" });

        expect(container.querySelector("[data-calendar-month]")?.textContent).toBe("November 2026");
    });

    it("glides the year strip and history down as a day's details open", () => {
        const animate = vi.fn();
        const rect = Element.prototype.getBoundingClientRect;
        Element.prototype.animate = animate;
        vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query }));
        Element.prototype.getBoundingClientRect = function (this: Element) {
            const pushed =
                this.hasAttribute("data-flip") && document.querySelector("[data-day-detail]") !== null;

            return { top: pushed ? 200 : 0 } as DOMRect;
        };

        try {
            const { container } = renderStats();

            fireEvent.click(day(container, "2026-12-10") as Element);

            const moved = animate.mock.contexts as Element[];

            expect(moved.some((element) => element.querySelector("[data-year-day]") !== null)).toBe(true);
            expect(moved.some((element) => element.id === "history")).toBe(true);
        } finally {
            Element.prototype.getBoundingClientRect = rect;
            Reflect.deleteProperty(Element.prototype, "animate");
            vi.unstubAllGlobals();
        }
    });

    it("opens a day's details and closes them on a second tap", () => {
        const { container } = renderStats();

        fireEvent.click(day(container, "2026-12-10") as Element);
        const detail = container.querySelector("[data-day-detail]");
        const value = (label: string) =>
            [...(detail?.querySelectorAll("dt") ?? [])].find((dt) => dt.textContent === label)
                ?.nextElementSibling?.textContent;

        expect(detail?.querySelector("h3")?.textContent).toBe("Thursday 10 December");
        expect(value("Best Ranked")).toBe("120");
        expect(value("Runs")).toBe("1");
        expect(value("Time")).toBe("0 min");

        fireEvent.click(day(container, "2026-12-10") as Element);

        expect(container.querySelector("[data-day-detail]")).toBeNull();
    });

    it("reads each day's state aloud", () => {
        const { container } = renderStats();

        expect(day(container, "2026-12-10")?.getAttribute("aria-label")).toContain("10 December, done");
        expect(day(container, TODAY)?.getAttribute("aria-label")).toContain("today");
    });

    it("scrolls to the history once the runs arrive", () => {
        const scroll = vi.fn();
        Element.prototype.scrollIntoView = scroll;
        const { setRuns } = renderStats("/stats#history", []);

        setRuns([run()]);

        expect(scroll.mock.contexts.some((element) => (element as Element).id === "history")).toBe(true);
    });

    it("scrolls back to the calendar when the streak is tapped there again", () => {
        const scroll = vi.fn();
        Element.prototype.scrollIntoView = scroll;
        const { container } = renderStats("/stats#calendar");
        scroll.mockClear();

        fireEvent.click(container.querySelector('[data-stat="streak"]') as Element);

        expect(scroll.mock.contexts.some((element) => (element as Element).id === "calendar")).toBe(true);
    });

    it("moves to the new month when the date turns over", () => {
        const { container, setNow } = renderStats();

        setNow(new Date(2027, 0, 1, 12));

        expect(container.querySelector("[data-calendar-month]")?.textContent).toBe("January 2027");
    });

    it("never jumps to a month before the first run from the year strip", () => {
        const { container } = renderStats();

        fireEvent.click(screen.getAllByRole("button", { name: /^Week of/ })[0] as Element);

        expect(container.querySelector("[data-calendar-month]")?.textContent).toBe("December 2026");
    });

    it("explains its day styles in a key", () => {
        const { container } = renderStats();
        const key = container.querySelector("[data-calendar-key]")?.textContent ?? "";

        for (const label of ["Done", "Frozen", "Played", "New best"]) {
            expect(key).toContain(label);
        }
    });

    it("draws the last 52 weeks under the month", () => {
        const { container } = renderStats();

        expect(container.querySelectorAll("[data-year-day]")).toHaveLength(364);
    });

    it("numbers the year's days and names its months and weekdays", () => {
        const { container } = renderStats();
        const months = [...container.querySelectorAll("[data-year-month]")].map((label) => label.textContent);

        expect(container.querySelector('[data-year-day="2026-12-10"]')?.textContent).toBe("10");
        // December 2025 has only two weeks in view, too few to fit its name, so January leads with the year.
        expect(months[0]).toBe("Jan 2026");
        expect(months.at(-1)).toBe("Dec");
        expect(months).toHaveLength(12);
        expect(container.querySelector("[data-year-weekdays]")?.textContent).toBe("MonTueWedThuFriSatSun");
    });

    it("scrolls to the calendar when a link asks for it", () => {
        const scroll = vi.fn();
        Element.prototype.scrollIntoView = scroll;

        renderStats("/stats#calendar");

        expect(scroll.mock.contexts.some((element) => (element as Element).id === "calendar")).toBe(true);
    });
});

describe("Calendar", () => {
    it("opens a frozen day that has runs", () => {
        const onSelect = vi.fn();
        const frozen = {
            day: "2026-12-02",
            date: 2,
            state: "frozen" as const,
            hasRuns: true,
            today: false,
            challenge: false,
            newBest: false,
            joinLeft: false,
            joinRight: false,
        };
        const { container } = render(() => (
            <Calendar
                weeks={[[frozen, null, null, null, null, null, null]]}
                title="December 2026"
                canPrev={false}
                canNext={false}
                onMove={() => {}}
                selected={null}
                onSelect={onSelect}
            />
        ));

        fireEvent.click(container.querySelector('[data-calendar-day="2026-12-02"]') as Element);

        expect(onSelect).toHaveBeenCalledWith("2026-12-02");
    });
});
