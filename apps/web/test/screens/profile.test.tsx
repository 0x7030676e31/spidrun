import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, fireEvent, screen, within } from "@solidjs/testing-library";
import type { RunRecord } from "@spidrun/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { App } from "../../src/App";
import type { AppUser } from "../../src/state/AppState";
import { renderWithAppState } from "../support/testAppState";

afterEach(() => {
    cleanup();
    localStorage.clear();
});

const FOLDS = ["goal", "chunks", "shop", "widgets"];

function openFolds(): void {
    for (const id of FOLDS) {
        localStorage.setItem(`spidrun:fold:${id}`, "open");
    }
}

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

describe("Profile folds", () => {
    it("starts every section closed, with Goal first", () => {
        const { container } = renderProfile({ user: github, runs: [ranked("2026-12-11", 350)] });
        const folds = [...container.querySelectorAll("[data-fold]")];

        expect(folds.map((fold) => fold.getAttribute("data-fold"))).toEqual(["goal", "chunks", "shop"]);
        expect(folds.every((fold) => !fold.hasAttribute("data-open"))).toBe(true);
    });

    it("sums up each closed section in its header", () => {
        const { container } = renderProfile({
            user: github,
            runs: [ranked("2026-12-11", 350)],
            profile: { goal: 3500 },
        });
        const summary = (id: string) =>
            container.querySelector(`[data-fold="${id}"] [data-fold-summary]`)?.textContent;

        expect(summary("goal")).toBe("3150 digits to go");
        expect(container.querySelector("[data-goal-bar]")).toBeNull();
        expect(summary("shop")).toMatch(/^\d+ decimals$/);
    });

    it("says when there is no goal yet", () => {
        const { container } = renderProfile({ user: github });

        expect(container.querySelector('[data-fold="goal"] [data-fold-summary]')?.textContent).toBe(
            "No goal yet",
        );
    });
});

describe("Profile", () => {
    beforeEach(openFolds);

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
        expect(screen.getByRole("button", { name: "Set a goal" })).toBeTruthy();

        cleanup();
        renderProfile({ user: github, runs: [ranked("2026-12-11", 400)], profile: { goal: 300 } });
        expect(screen.getByRole("button", { name: "Goal reached, set a new one" })).toBeTruthy();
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

    it("sets a goal from the prompt", () => {
        const { updateProfile } = renderProfile({ user: github });

        fireEvent.click(screen.getByRole("button", { name: "Set a goal" }));
        fireEvent.input(screen.getByLabelText("Goal (digits, blank for none)"), {
            target: { value: "3500" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        expect(updateProfile).toHaveBeenCalledWith({ goal: 3500 });
    });

    it("edits the goal in a dialog and cancels without saving", () => {
        const { updateProfile } = renderProfile({ user: github, profile: { goal: 300 } });

        fireEvent.click(screen.getByRole("button", { name: "Change goal" }));
        const dialog = screen.getByRole("dialog", { name: "Goal" });

        expect(within(dialog).getByLabelText("Goal (digits, blank for none)")).toBeTruthy();

        fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

        expect(screen.queryByRole("dialog")).toBeNull();
        expect(updateProfile).not.toHaveBeenCalled();
    });

    it("closes the dialog once the goal is saved", () => {
        renderProfile({ user: github, profile: { goal: 300 } });

        fireEvent.click(screen.getByRole("button", { name: "Change goal" }));
        fireEvent.input(screen.getByLabelText("Goal (digits, blank for none)"), { target: { value: "500" } });
        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("returns focus to the goal's button after the first goal is saved", () => {
        renderProfile({ user: github });

        const open = screen.getByRole("button", { name: "Set a goal" });
        open.focus();
        fireEvent.click(open);
        fireEvent.input(screen.getByLabelText("Goal (digits, blank for none)"), { target: { value: "500" } });
        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        expect(document.activeElement).toBe(screen.getByRole("button", { name: "Change goal" }));
    });

    it("keeps the stored goal and explains a non-positive entry", () => {
        const { updateProfile } = renderProfile({ user: github, profile: { goal: 300 } });

        fireEvent.click(screen.getByRole("button", { name: "Change goal" }));
        const input = screen.getByLabelText("Goal (digits, blank for none)") as HTMLInputElement;
        fireEvent.input(input, { target: { value: "-5" } });
        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        expect(updateProfile).not.toHaveBeenCalled();
        expect(screen.getByText("Goal must be a positive number")).toBeTruthy();
        expect(input.value).toBe("300");
    });

    it("clears the goal when the entry is blank", () => {
        const { updateProfile } = renderProfile({ user: github, profile: { goal: 300 } });

        fireEvent.click(screen.getByRole("button", { name: "Change goal" }));
        fireEvent.input(screen.getByLabelText("Goal (digits, blank for none)"), { target: { value: "" } });
        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        expect(updateProfile).toHaveBeenCalledWith({ goal: null });
    });

    it("keeps the stored goal on a malformed number entry", () => {
        const { updateProfile } = renderProfile({ user: github, profile: { goal: 300 } });

        fireEvent.click(screen.getByRole("button", { name: "Change goal" }));
        const input = screen.getByLabelText("Goal (digits, blank for none)") as HTMLInputElement;
        Object.defineProperty(input, "validity", { value: { badInput: true } });
        fireEvent.input(input, { target: { value: "" } });
        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        expect(updateProfile).not.toHaveBeenCalled();
        expect(input.value).toBe("300");
    });

    it("offers sign-out to a signed-in user, disabled without Firebase", () => {
        renderProfile({ user: github });

        const signOut = screen.getByRole("button", { name: "Sign out" }) as HTMLButtonElement;

        expect(signOut.disabled).toBe(true);
        expect(screen.queryByRole("link", { name: "Sign in to keep your runs" })).toBeNull();
    });

    it("sends a guest to sign in instead of offering sign-out, which would lose their runs", () => {
        renderProfile();

        expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
    });

    it("hides the Widgets section on the website", () => {
        renderProfile({ user: github });

        expect(screen.queryByRole("heading", { name: "Widgets" })).toBeNull();
    });
});
