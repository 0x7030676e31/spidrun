import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, screen } from "@solidjs/testing-library";
import type { RunRecord } from "@spidrun/core";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "../src/App";
import { APK_URL } from "../src/lib/download";
import type { AppUser } from "../src/state/AppState";
import { renderWithAppState } from "./support/testAppState";

afterEach(cleanup);

const NOW = new Date(2026, 11, 11, 12);

function run(localDay: string): RunRecord {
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
        localDay,
        createdAt: NOW.getTime(),
    };
}

function renderAt(path: string, overrides: Parameters<typeof renderWithAppState>[1] = {}) {
    const history = createMemoryHistory();
    history.set({ value: path, replace: true });

    return renderWithAppState(
        () => <App router={(props) => <MemoryRouter history={history}>{props.children}</MemoryRouter>} />,
        { now: NOW, ...overrides },
    );
}

const signedIn: AppUser = {
    uid: "u",
    isAnonymous: false,
    displayName: "Ada",
    email: null,
    provider: "google",
};

const stat = (container: HTMLElement, name: string): string =>
    container.querySelector(`[data-stat="${name}"]`)?.textContent ?? "";

describe("Shell", () => {
    it("shows the stats and the account link on Today", () => {
        const runs = ["2026-12-09", "2026-12-10", "2026-12-11"].map(run);
        const { container } = renderAt("/", { runs });

        expect(stat(container, "streak")).toContain("3");
        expect(stat(container, "freezes")).toContain("0");
        expect(stat(container, "threshold")).toContain("15");
        expect(container.querySelector("[data-account]")?.getAttribute("href")).toBe("/profile");
    });

    it("shortens big numbers in the top bar but reads them out whole", () => {
        const { container } = renderAt("/", {
            runs: [{ ...run("2026-12-10"), endPos: 24_000, digits: 24_000 }],
        });
        const threshold = container.querySelector('[data-stat="threshold"]');

        expect(threshold?.textContent).toBe("12k");
        expect(threshold?.getAttribute("aria-label")).toBe("Today's threshold 12000 digits");
    });

    it("hints at signing in on the account link for a guest only", () => {
        const guest = renderAt("/", { user: { ...signedIn, isAnonymous: true } });
        expect(guest.container.querySelector("[data-account]")?.getAttribute("aria-label")).toBe(
            "Profile, sign in to sync",
        );

        cleanup();
        const member = renderAt("/", { user: signedIn });
        expect(member.container.querySelector("[data-account]")?.getAttribute("aria-label")).toBe("Profile");
    });

    it("keeps the flame grey until today's session is done", () => {
        const flame = (container: HTMLElement) => container.querySelector('[data-stat="streak"]');
        const before = renderAt("/", { runs: ["2026-12-09", "2026-12-10"].map(run) });

        expect(stat(before.container, "streak")).toContain("2");
        expect(flame(before.container)?.hasAttribute("data-lit")).toBe(false);

        cleanup();
        const after = renderAt("/", { runs: ["2026-12-09", "2026-12-10", "2026-12-11"].map(run) });

        expect(flame(after.container)?.hasAttribute("data-lit")).toBe(true);
    });

    it("opens the calendar from the streak", () => {
        const { container } = renderAt("/");
        const streak = container.querySelector('[data-stat="streak"]');

        expect(streak?.tagName).toBe("A");
        expect(streak?.getAttribute("href")).toBe("/stats#calendar");
    });

    it("marks the active tab", () => {
        renderAt("/train");
        expect(screen.getByRole("link", { name: "Train" }).getAttribute("aria-current")).toBe("page");

        cleanup();
        renderAt("/chunks");
        expect(screen.getByRole("link", { name: "Learn" }).getAttribute("aria-current")).toBe("page");
        expect(screen.getByRole("link", { name: "Today" }).getAttribute("aria-current")).toBeNull();
    });

    it("highlights no tab on the profile", () => {
        renderAt("/profile");

        for (const name of ["Today", "Train", "Learn", "Reference"]) {
            expect(screen.getByRole("link", { name }).getAttribute("aria-current"), name).toBeNull();
        }
    });

    it("leaves the shell off run screens", () => {
        for (const path of ["/ranked", "/practice", "/challenge"]) {
            const { container } = renderAt(path);

            expect(container.querySelector("[data-tabbar]"), path).toBeNull();
            expect(container.querySelector("[data-topbar]"), path).toBeNull();

            cleanup();
        }
    });

    it("shows the shell on a deep link to a tab", () => {
        const { container } = renderAt("/reference");

        expect(container.querySelector("[data-tabbar]")).not.toBeNull();
        expect(container.querySelector("[data-topbar]")).not.toBeNull();
    });

    it("doubles the tab bar as the desktop sidebar", () => {
        const { container } = renderAt("/");
        const nav = container.querySelector("[data-tabbar]");

        // The π tile sits before the name, and the "pi" inside it is picked out.
        const wordmark = nav?.querySelector("[data-wordmark]");

        expect(wordmark?.getAttribute("aria-label")).toBe("Spidrun");
        expect(wordmark?.getAttribute("href")).toBe("/?welcome");
        expect(wordmark?.textContent).toBe("spidrun");
        expect(wordmark?.querySelector("svg")).not.toBeNull();
        expect(wordmark?.querySelector("[data-pi]")?.textContent).toBe("pi");
        expect(nav?.querySelector('a[href="/profile"]')).not.toBeNull();
    });

    it("links to the source and the author in the sidebar", () => {
        const { container } = renderAt("/");
        const nav = container.querySelector("[data-tabbar]");

        expect(
            nav?.querySelector('a[href="https://github.com/0x7030676e31/spidrun"]')?.textContent,
        ).toContain("Source");
        const author = nav?.querySelector('a[href="https://github.com/0x7030676e31"]');

        expect(author?.textContent).toBe("0x7030676e31");
        expect(author?.querySelector("svg")).not.toBeNull();
        expect(author?.getAttribute("aria-label")).toBe("@0x7030676e31");
    });

    it("offers the Android app on the website", () => {
        const { container } = renderAt("/");
        const nav = container.querySelector("[data-tabbar]");

        const links = nav?.querySelectorAll(`a[href="${APK_URL}"]`) ?? [];

        expect(links).toHaveLength(1);
        expect(links[0]?.textContent).toBe("Get the app");
    });

    it("shows a profile card in the rail, except on the profile itself", () => {
        const home = renderAt("/", { user: signedIn, profile: { goal: 3500 } });
        const card = home.container.querySelector("[data-rail-profile]");

        expect(card?.getAttribute("href")).toBe("/profile");
        expect(card?.textContent).toContain("Ada");
        expect(card?.querySelector("[data-goal-bar]")).not.toBeNull();

        cleanup();
        const profile = renderAt("/profile", { user: signedIn });
        expect(profile.container.querySelector("[data-rail-profile]")).toBeNull();
    });

    it("shows the level and the XP toward the next one in the top bar and the rail", () => {
        // 4 runs of 30 digits: 120 XP, level 2 with 20 of its 112.
        const runs = ["2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"].map(run);
        const { container } = renderAt("/", { runs, user: signedIn });
        const ring = container.querySelector("[data-account] [data-level-ring]");

        expect(ring?.getAttribute("role")).toBe("progressbar");
        expect(ring?.getAttribute("aria-label")).toBe("Level 2, 20 of 112 XP");
        expect(ring?.getAttribute("aria-valuenow")).toBe("20");
        expect(ring?.getAttribute("aria-valuemax")).toBe("112");
        expect(container.querySelector("[data-account] [data-level-number]")?.textContent).toBe("2");
        expect(container.querySelector("[data-rail-profile] [data-rail-level]")?.textContent).toContain(
            "Level 2",
        );
    });

    it("renders the daily stats once", () => {
        const { container } = renderAt("/");

        expect(container.querySelectorAll('[data-stat="streak"]')).toHaveLength(1);
    });
});
