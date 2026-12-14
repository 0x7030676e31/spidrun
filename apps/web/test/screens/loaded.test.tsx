import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "../../src/App";
import type { Feedback } from "../../src/lib/feedback";
import { createFakeClock } from "../support/fakeClock";
import { renderWithAppState } from "../support/testAppState";

afterEach(cleanup);

const NOW = new Date(2026, 11, 11, 12);

function renderRoute(path: string, overrides: Parameters<typeof renderWithAppState>[1]) {
    const history = createMemoryHistory();
    history.set({ value: path, replace: true });
    const feedback: Feedback = {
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

    return renderWithAppState(
        () => (
            <App
                clock={createFakeClock(NOW.getTime())}
                feedback={feedback}
                router={(props) => <MemoryRouter history={history}>{props.children}</MemoryRouter>}
            />
        ),
        { now: NOW, ...overrides },
    );
}

const disabled = (name: string): boolean =>
    (screen.getByRole("button", { name }) as HTMLButtonElement).disabled;

describe("before the user's data has arrived", () => {
    it.each([
        ["/ranked", "Start"],
        ["/challenge", "Start"],
        ["/sequence", "Start"],
        ["/practice", "Start"],
        ["/settings", "Change day end"],
        ["/settings", "Rebase reference best"],
    ])("disables %s %s", (path, name) => {
        renderRoute(path, { loaded: false });

        expect(disabled(name)).toBe(true);
        expect(screen.getAllByText("Loading your data...").length).toBeGreaterThan(0);
        expect(document.querySelector('[role="status"] [data-mood]')?.getAttribute("data-mood")).toBe(
            "running",
        );
    });

    it("waits for the data before picking chunks to review", () => {
        renderRoute("/review", { loaded: false });

        expect(screen.queryByRole("button", { name: "Go" })).toBeNull();
        expect(screen.getByText("Loading your data...")).toBeTruthy();
    });

    it("disables the chunk drills", () => {
        renderRoute("/chunks/2", { loaded: false });

        expect(disabled("Whole chunk")).toBe(true);
        expect(disabled("Run-up")).toBe(true);
    });

    it("says when the data couldn't load", () => {
        renderRoute("/ranked", { loaded: false, loadFailed: true });

        expect(disabled("Start")).toBe(true);
        expect(screen.getByText("Couldn't load your data")).toBeTruthy();
        expect(document.querySelector('[role="status"] [data-mood]')?.getAttribute("data-mood")).toBe("oops");
    });

    it("enables them once loaded", () => {
        renderRoute("/ranked", { loaded: true });

        expect(disabled("Start")).toBe(false);
        expect(screen.queryByText("Loading your data...")).toBeNull();
    });
});
