import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, fireEvent, screen } from "@solidjs/testing-library";
import {
    chestDecimals,
    dailyQuests,
    decimalsBalance,
    defaultProfile,
    type Profile,
    type Quest,
    type RunRecord,
} from "@spidrun/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../../src/App";
import { questLabel } from "../../src/components/Quests/Quests";
import type { Feedback } from "../../src/lib/feedback";
import { renderWithAppState } from "../support/testAppState";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
});

const NOW = new Date(2026, 11, 11, 12);
const TODAY = "2026-12-11";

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
        localDay: TODAY,
        createdAt: NOW.getTime(),
        ...overrides,
    };
}

/** Runs that finish this quest today. */
function finishing(quest: Quest): RunRecord[] {
    switch (quest.kind) {
        case "digits":
        case "rankedRun":
            return [run({ endPos: quest.target, digits: quest.target })];
        case "target":
            return [run()];
        case "challenge":
            return [run({ mode: "challenge", challengePassed: true, threshold: null })];
        case "lesson":
            return [run({ mode: "lesson", startDigit: 1, endPos: 10, digits: 40, chunkTarget: 1 })];
        case "review":
            return [run({ mode: "review", endPos: 100, digits: 100, chunkTarget: 1 })];
        case "cleanChunk":
            return [run({ mode: "learn", endPos: 100, digits: 100, chunkTarget: 1 })];
    }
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

function renderAt(path: string, overrides: Parameters<typeof renderWithAppState>[1] = {}) {
    const history = createMemoryHistory();
    history.set({ value: path, replace: true });
    const feedback = stubFeedback();

    const view = renderWithAppState(
        () => (
            <App
                feedback={feedback}
                router={(props) => <MemoryRouter history={history}>{props.children}</MemoryRouter>}
            />
        ),
        { now: NOW, ...overrides },
    );

    return { ...view, history, feedback };
}

const quests = dailyQuests(TODAY);
const first = quests[0] as Quest;

describe("Quests on Today", () => {
    it("lists today's three quests with their progress", () => {
        const { container } = renderAt("/");

        expect(container.querySelectorAll("[data-quest]")).toHaveLength(3);
        expect(screen.queryByRole("link", { name: /Open chest/ })).toBeNull();
    });

    it("counts every quest's progress, a single-step quest as 0 / 1", () => {
        const { container } = renderAt("/");
        const counts = [...container.querySelectorAll("[data-quest]")].map(
            (row) => row.querySelector("[data-quest-count]")?.textContent,
        );

        expect(counts).toEqual(quests.map((quest) => `0 / ${quest.target}`));
    });

    it("offers the chest of a finished quest, and not once it's opened", () => {
        const runs = finishing(first);
        renderAt("/", { runs });

        const name = `Open the chest for ${questLabel(first)}`;

        expect(screen.getByRole("link", { name }).getAttribute("href")).toBe("/chest/0");

        cleanup();
        renderAt("/", { runs, profile: { claims: [{ day: TODAY, quest: 0, decimals: 15 }] } });

        expect(screen.queryByRole("link", { name })).toBeNull();
        expect(screen.queryByText("Chest opened")).toBeNull();
    });
});

describe("Chest", () => {
    it("opens in three taps, records the claim and pays its decimals", () => {
        const { updateProfile, container } = renderAt("/chest/0", { runs: finishing(first) });
        const chest = screen.getByRole("button", { name: /Tap to open/ });

        fireEvent.click(chest);
        fireEvent.click(chest);

        expect(updateProfile).not.toHaveBeenCalled();

        fireEvent.click(chest);

        expect(updateProfile).toHaveBeenCalledWith({
            claims: [{ day: TODAY, quest: 0, decimals: chestDecimals(TODAY, 0) }],
        });
        expect(container.querySelector('[data-result="decimals"]')?.textContent).toBe(
            `+${chestDecimals(TODAY, 0)}`,
        );
        expect(document.activeElement).toBe(screen.getByRole("button", { name: "Continue" }));
        expect(container.querySelector("[data-chest-status]")?.getAttribute("aria-live")).toBe("polite");
    });

    it("pays for the day it was opened on, even across midnight", () => {
        const { updateProfile, setNow } = renderAt("/chest/0", { runs: finishing(first) });
        const chest = screen.getByRole("button", { name: /Tap to open/ });

        fireEvent.click(chest);
        setNow(new Date(2026, 11, 12, 0, 1));
        fireEvent.click(chest);
        fireEvent.click(chest);

        expect(updateProfile).toHaveBeenCalledWith({
            claims: [{ day: TODAY, quest: 0, decimals: chestDecimals(TODAY, 0) }],
        });
    });

    it("closes at midnight if it wasn't tapped", () => {
        const { setNow } = renderAt("/chest/0", { runs: finishing(first) });

        setNow(new Date(2026, 11, 12, 0, 1));

        expect(screen.queryByRole("button", { name: /Tap to open/ })).toBeNull();
    });

    it("has nothing to open for an unfinished quest", () => {
        renderAt("/chest/0");

        expect(screen.getByText("Nothing to open yet")).toBeTruthy();
        expect(screen.queryByRole("button", { name: /Tap to open/ })).toBeNull();
    });
});

describe("Progress on the profile", () => {
    // Profile's sections start folded; these tests look inside them.
    beforeEach(() => {
        for (const id of ["chunks", "shop"]) {
            localStorage.setItem(`spidrun:fold:${id}`, "open");
        }
    });

    const rich = [run({ endPos: 3000, digits: 3000, localDay: "2026-12-10" })];

    it("shows the level, its badge, the XP to the next level and the decimals", () => {
        const { container } = renderAt("/profile", { runs: rich });
        const balance = decimalsBalance(rich, defaultProfile());

        expect(screen.getByText("Level 16")).toBeTruthy();
        expect(container.querySelector("[data-badge]")?.getAttribute("data-frame")).toBe("circle");
        expect(container.querySelector('[data-stat="decimals"]')?.textContent).toContain(String(balance));
    });

    it("lists the best chunks with their tier", () => {
        renderAt("/profile", { runs: rich });
        const rows = screen.getAllByRole("listitem").filter((li) => li.hasAttribute("data-best-chunk"));

        expect(rows).toHaveLength(5);
        expect(rows[0]?.textContent).toContain("Chunk 1");
        expect(rows[0]?.textContent).toContain("100 points");
    });

    it("buys a freeze, then not again today", () => {
        const { updateProfile } = renderAt("/profile", { runs: rich });

        fireEvent.click(screen.getByRole("button", { name: /Buy a streak freeze/ }));

        expect(updateProfile).toHaveBeenCalledWith({
            purchases: [{ day: TODAY, item: "freeze", price: 100 }],
        });
        expect(screen.getByRole("button", { name: /Buy a streak freeze/ }).hasAttribute("disabled")).toBe(
            true,
        );
    });

    it("buys a look and the figure wears it", () => {
        const { container } = renderAt("/profile", { runs: rich });

        fireEvent.click(screen.getByRole("button", { name: "Buy Cap for 150 decimals" }));

        expect(container.querySelector("[data-character]")?.getAttribute("data-look")).toBe("cap");
        expect(screen.getByRole("button", { name: "Take off Cap" })).toBeTruthy();
    });

    it("shows the decimals in the top bar", () => {
        const profile: Profile = { ...defaultProfile() };
        const { container } = renderAt("/", { runs: rich, profile });

        expect(container.querySelector('[data-topbar] [data-stat="decimals"]')?.textContent).toContain(
            String(decimalsBalance(rich, profile)),
        );
    });

    it("says how many decimals a look still needs", () => {
        renderAt("/profile");

        expect(
            screen.getByRole("button", { name: "Buy Cap for 150 decimals" }).hasAttribute("disabled"),
        ).toBe(true);
        expect(document.querySelector('[data-look-item="cap"]')?.textContent).toContain(
            "150 more decimals to go",
        );
    });

    it("spends nothing before the profile has loaded", () => {
        renderAt("/profile", { runs: rich, loaded: false });

        expect(screen.getByRole("button", { name: /Buy a streak freeze/ }).hasAttribute("disabled")).toBe(
            true,
        );
        expect(screen.getByRole("button", { name: /Buy Cap/ }).hasAttribute("disabled")).toBe(true);
    });
});

describe("Chest before loading", () => {
    it("can't be tapped until the profile has loaded", () => {
        renderAt("/chest/0", { runs: finishing(first), loaded: false });

        expect(screen.queryByRole("button", { name: /Tap to open/ })).toBeNull();
    });
});
