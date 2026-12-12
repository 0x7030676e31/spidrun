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

        expect(screen.getByLabelText("Streak").textContent).toContain("3");
        expect(screen.getByText("Done today")).toBeTruthy();
        expect(screen.getByText("30 digits, 2 lives left")).toBeTruthy();
    });

    it("shows the guest banner for an anonymous user only", () => {
        renderHome({ user: { uid: "u", isAnonymous: true } });
        expect(screen.getByText("Signed in as guest, sign in to sync")).toBeTruthy();

        cleanup();
        renderHome({ user: { uid: "u", isAnonymous: false } });
        expect(screen.queryByText("Signed in as guest, sign in to sync")).toBeNull();
    });

    it("opens the frontier chunk from Learn", () => {
        renderHome({ profile: { frontier: 4 } });

        expect(screen.getByRole("link", { name: "Learn" }).getAttribute("href")).toBe("/chunks/4");
    });
});
