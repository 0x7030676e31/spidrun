import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, screen } from "@solidjs/testing-library";
import type { RunRecord } from "@spidrun/core";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "../../src/App";
import { renderWithAppState } from "../support/testAppState";

afterEach(cleanup);

const NOW = new Date(2026, 11, 11, 12);

function run(overrides: Partial<RunRecord> = {}): RunRecord {
    return {
        mode: "ranked",
        inputStyle: "classic",
        startDigit: 1,
        endPos: 30,
        digits: 30,
        livesLeft: 2,
        durationMs: 60_000,
        splits: [],
        mistakes: [],
        chunkTarget: null,
        threshold: 1,
        challengePassed: null,
        localDay: "2026-12-11",
        createdAt: NOW.getTime(),
        ...overrides,
    };
}

function renderHome(overrides: Parameters<typeof renderWithAppState>[1] = {}) {
    const history = createMemoryHistory();
    history.set({ value: "/", replace: true });

    return renderWithAppState(
        () => <App router={(props) => <MemoryRouter history={history}>{props.children}</MemoryRouter>} />,
        { now: NOW, ...overrides },
    );
}

describe("Home", () => {
    it("shows the streak and that today is done", () => {
        const runs = ["2026-12-09", "2026-12-10", "2026-12-11"].map((localDay) => run({ localDay }));
        renderHome({ runs });

        expect(screen.getByLabelText("Streak 3 days")).toBeTruthy();
        expect(screen.getByText("Done today")).toBeTruthy();
        expect(screen.getByText("Best today: 30 digits")).toBeTruthy();
    });

    it("shows Rho proud once today is done, waving while a streak waits, happy otherwise", () => {
        const mood = (container: HTMLElement) =>
            container.querySelector('[aria-label="Today"] [data-mood]')?.getAttribute("data-mood");

        const done = renderHome({ runs: [run()] });
        expect(mood(done.container)).toBe("proud");

        cleanup();
        const waiting = renderHome({ runs: [run({ localDay: "2026-12-10" })] });
        expect(mood(waiting.container)).toBe("waving");

        cleanup();
        const fresh = renderHome();
        expect(mood(fresh.container)).toBe("happy");
    });

    it("shows the threshold on the Ranked button", () => {
        renderHome({ runs: [run({ localDay: "2026-12-10" })] });

        const ranked = screen.getByRole("link", { name: /Ranked/ });

        expect(ranked.getAttribute("href")).toBe("/ranked");
        expect(ranked.textContent).toContain("15");
    });

    it("continues the frontier chunk with its progress", () => {
        renderHome({
            profile: { frontier: 9 },
            runs: [1, 2, 3].map((createdAt) =>
                run({ mode: "learn", chunkTarget: 1, endPos: 100, digits: 100, createdAt }),
            ),
        });

        const card = screen.getByRole("link", { name: /Chunk 2/ });

        expect(card.getAttribute("href")).toBe("/chunks/2");
        expect(card.textContent).toContain("0%");
    });

    it("counts challenge attempts only once there are some", () => {
        renderHome();

        expect(screen.getByRole("link", { name: /Daily challenge/ }).textContent).not.toContain("attempt");

        cleanup();
        renderHome({ runs: [run({ mode: "challenge", challengePassed: false })] });

        expect(screen.getByRole("link", { name: /Daily challenge/ }).textContent).toContain(
            "1 attempt today",
        );
    });

    it("shows the challenge as passed", () => {
        renderHome({ runs: [run({ mode: "challenge", challengePassed: true })] });

        const card = screen.getByRole("link", { name: /Daily challenge/ });

        expect(card.getAttribute("href")).toBe("/challenge");
        expect(card.textContent).toContain("Passed");
    });
});
