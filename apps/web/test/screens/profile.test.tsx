import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, screen } from "@solidjs/testing-library";
import type { RunRecord } from "@spidrun/core";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "../../src/App";
import type { AppUser } from "../../src/state/AppState";
import { renderWithAppState } from "../support/testAppState";

afterEach(cleanup);

const NOW = new Date(2026, 11, 11, 12);

const github: AppUser = { uid: "u", isAnonymous: false, displayName: "Ada", email: null, provider: "github" };

function ranked(localDay: string, digits: number): RunRecord {
    return {
        mode: "ranked",
        inputStyle: "classic",
        startDigit: 1,
        endPos: digits,
        digits,
        livesLeft: 0,
        durationMs: 60_000,
        splits: [],
        mistakes: [],
        chunkTarget: null,
        threshold: 1,
        challengePassed: null,
        localDay,
        createdAt: NOW.getTime(),
    };
}

function renderProfile(overrides: Parameters<typeof renderWithAppState>[1] = {}) {
    const history = createMemoryHistory();
    history.set({ value: "/profile", replace: true });

    return renderWithAppState(
        () => <App router={(props) => <MemoryRouter history={history}>{props.children}</MemoryRouter>} />,
        { now: NOW, ...overrides },
    );
}

const stat = (container: HTMLElement, name: string): string =>
    container.querySelector(`[data-stat="${name}"]`)?.textContent ?? "";

describe("Profile", () => {
    it("names the player and how they signed in", () => {
        renderProfile({ user: github });

        expect(screen.getByRole("heading", { name: "Ada" })).toBeTruthy();
        expect(screen.getByText("Signed in with GitHub")).toBeTruthy();
    });

    it("shows best, streaks, total digits and chunks mastered", () => {
        const runs = [ranked("2026-12-10", 120), ranked("2026-12-11", 350)];
        const { container } = renderProfile({ user: github, runs });

        expect(stat(container, "best")).toContain("350");
        expect(stat(container, "streak")).toContain("2");
        expect(stat(container, "longest")).toContain("2");
        expect(stat(container, "total")).toContain("470");
        expect(stat(container, "mastered")).toContain("0");
    });

    it("tracks progress toward the goal", () => {
        const { container } = renderProfile({
            user: github,
            runs: [ranked("2026-12-11", 350)],
            profile: { goal: 3500 },
        });
        const bars = [...container.querySelectorAll("[data-goal-bar]")];

        expect(screen.getByText("3150 digits to go")).toBeTruthy();
        expect(bars.map((b) => b.getAttribute("data-percent"))).toEqual(["10", "0"]);
    });

    it("asks for a goal when there is none, and a new one once reached", () => {
        renderProfile({ user: github });
        expect(screen.getByText("Set a goal")).toBeTruthy();

        cleanup();
        renderProfile({ user: github, runs: [ranked("2026-12-11", 400)], profile: { goal: 300 } });
        expect(screen.getByText("Goal reached, set a new one")).toBeTruthy();
    });

    it("offers a guest a way to sign in", () => {
        renderProfile();

        expect(screen.getByRole("heading", { name: "Guest" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "Sign in to keep your runs" }).getAttribute("href")).toBe(
            "/signin",
        );
    });

    it("links to settings", () => {
        renderProfile({ user: github });

        expect(screen.getByRole("link", { name: "Settings" }).getAttribute("href")).toBe("/settings");
    });
});
