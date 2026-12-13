import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, fireEvent, screen, within } from "@solidjs/testing-library";
import type { RunRecord } from "@spidrun/core";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "../../src/App";
import { pick, selectButton } from "../support/pick";
import { renderWithAppState } from "../support/testAppState";

afterEach(cleanup);

const NOW = new Date(2026, 11, 11, 12);

function renderSettings(overrides: Parameters<typeof renderWithAppState>[1] = {}) {
    const history = createMemoryHistory();
    history.set({ value: "/settings", replace: true });

    return renderWithAppState(
        () => <App router={(props) => <MemoryRouter history={history}>{props.children}</MemoryRouter>} />,
        { now: NOW, ...overrides },
    );
}

const changeDayEnd = (hour: string): void => {
    pick("Day ends at", hour);
    fireEvent.click(screen.getByRole("button", { name: "Change day end" }));
};

describe("Settings", () => {
    it("names the day-end hours as times", () => {
        renderSettings();

        fireEvent.click(selectButton("Day ends at"));

        expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
            "00:00",
            "01:00",
            "02:00",
            "03:00",
            "04:00",
        ]);
    });

    it("links to the source and the author", () => {
        renderSettings();
        const page = within(screen.getByRole("main"));

        expect(page.getByRole("link", { name: /Source/ }).getAttribute("href")).toBe(
            "https://github.com/0x7030676e31/spidrun",
        );
        expect(page.getByRole("link", { name: "@0x7030676e31" }).getAttribute("href")).toBe(
            "https://github.com/0x7030676e31",
        );
    });

    it("shows the app's version, linking to its release", () => {
        renderSettings();
        const version = within(screen.getByRole("main")).getByRole("link", { name: /^Version / });

        expect(version.textContent).toMatch(/^v\d+\.\d+\.\d+$/);
        expect(version.getAttribute("href")).toBe(
            `https://github.com/0x7030676e31/spidrun/releases/tag/${version.textContent}`,
        );
    });

    it("explains a rollover change inside the cooldown and saves nothing", () => {
        const { updateProfile } = renderSettings({
            profile: { rollover: [{ hour: 1, effectiveFrom: "2026-12-01" }] },
        });

        changeDayEnd("02:00");

        expect(screen.getByText("You can change this again on 2026-12-30")).toBeTruthy();
        expect(updateProfile).not.toHaveBeenCalled();
    });

    it("saves a valid rollover change as the new history", () => {
        const { updateProfile } = renderSettings();

        changeDayEnd("02:00");

        expect(updateProfile).toHaveBeenCalledWith({ rollover: [{ hour: 2, effectiveFrom: "2026-12-12" }] });
    });

    it("says when the rollover hour is already set", () => {
        const { updateProfile } = renderSettings();

        changeDayEnd("00:00");

        expect(screen.getByText("Already set")).toBeTruthy();
        expect(updateProfile).not.toHaveBeenCalled();
    });

    it("refuses a rebase without recent ranked runs", () => {
        const { updateProfile } = renderSettings();

        fireEvent.click(screen.getByRole("button", { name: "Rebase reference best" }));

        expect(screen.getByText("No ranked runs in the last 30 days")).toBeTruthy();
        expect(updateProfile).not.toHaveBeenCalled();
    });

    it("rebases to a lower recent best", () => {
        const base: RunRecord = {
            mode: "ranked",
            inputStyle: "classic",
            startDigit: 1,
            endPos: 100,
            digits: 100,
            livesLeft: 0,
            durationMs: 1,
            splits: [],
            mistakes: [],
            chunkTarget: null,
            threshold: 1,
            challengePassed: null,
            localDay: "2026-10-01",
            createdAt: 0,
        };
        const recent = { ...base, digits: 40, endPos: 40, localDay: "2026-12-10" };
        const { updateProfile } = renderSettings({ runs: [base, recent] });

        fireEvent.click(screen.getByRole("button", { name: "Rebase reference best" }));

        expect(updateProfile).toHaveBeenCalledWith({ referenceBest: { value: 40, rebasedOn: "2026-12-11" } });
    });

    it("shows readable option labels and saves the stored values", () => {
        const { updateProfile } = renderSettings();
        expect(selectButton("Keypad size").textContent).toBe("Medium");
        expect(selectButton("Keypad layout").textContent).toBe("Phone");

        fireEvent.click(selectButton("Scramble"));
        expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
            "Off",
            "Once per run",
            "After every digit",
        ]);
        fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });

        pick("Keypad size", "Large");

        expect(updateProfile).toHaveBeenCalledWith({ keypadSize: "l" });
    });

    it("has no wide keys option", () => {
        renderSettings();

        expect(screen.queryByLabelText("Wide Backspace and Enter keys")).toBeNull();
    });

    it("saves the idle timeout in whole minutes, clamped by core", () => {
        const { updateProfile } = renderSettings();

        fireEvent.change(screen.getByLabelText("Idle timeout (minutes)"), { target: { value: "99" } });

        expect(updateProfile).toHaveBeenCalledWith({ idleTimeoutMs: 15 * 60_000 });
    });

    it("keeps the stored hint delay and explains an out-of-range entry", () => {
        const { updateProfile } = renderSettings({ profile: { hintDelaySec: 5 } });
        const input = screen.getByLabelText(/Hint delay/) as HTMLInputElement;

        fireEvent.change(input, { target: { value: "31" } });

        expect(updateProfile).not.toHaveBeenCalled();
        expect(screen.getByText("Hint delay must be 1 to 30 seconds")).toBeTruthy();
        expect(input.value).toBe("5");
    });

    it("clears the hint delay when the entry is blank", () => {
        const { updateProfile } = renderSettings({ profile: { hintDelaySec: 5 } });

        fireEvent.change(screen.getByLabelText(/Hint delay/), { target: { value: "" } });

        expect(updateProfile).toHaveBeenCalledWith({ hintDelaySec: null });
    });

    it("keeps the stored hint delay on a malformed number entry", () => {
        const { updateProfile } = renderSettings({ profile: { hintDelaySec: 5 } });
        const hint = screen.getByLabelText(/Hint delay/) as HTMLInputElement;

        Object.defineProperty(hint, "validity", { value: { badInput: true } });
        fireEvent.change(hint, { target: { value: "" } });

        expect(updateProfile).not.toHaveBeenCalled();
        expect(screen.getByText("Hint delay must be 1 to 30 seconds")).toBeTruthy();
        expect(hint.value).toBe("5");
    });
    it("saves a setting from its control", () => {
        const { updateProfile } = renderSettings();

        pick("Digit group", "20");

        expect(updateProfile).toHaveBeenCalledWith({ digitGroup: 20 });
    });

    it("switches the theme", () => {
        const { updateProfile } = renderSettings();
        fireEvent.click(selectButton("Theme"));

        expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["System", "Dark", "Light"]);

        fireEvent.click(screen.getByRole("option", { name: "Dark" }));

        expect(updateProfile).toHaveBeenCalledWith({ theme: "dark" });
    });

    it("turns goal progress off", () => {
        const { updateProfile } = renderSettings();

        fireEvent.click(screen.getByRole("checkbox", { name: "Show goal progress" }));

        expect(updateProfile).toHaveBeenCalledWith({ showGoalProgress: false });
    });

    it("picks a palette from its swatches", () => {
        const { updateProfile } = renderSettings();
        const group = screen.getByRole("group", { name: "Palette" });
        const swatches = [...group.querySelectorAll<HTMLInputElement>('input[type="radio"]')];

        expect(swatches.map((s) => s.getAttribute("aria-label"))).toEqual([
            "Lime",
            "Ocean",
            "Ember",
            "Grape",
            "Rose",
        ]);
        expect(swatches[0]?.checked).toBe(true);

        fireEvent.click(screen.getByRole("radio", { name: "Ocean" }));

        expect(updateProfile).toHaveBeenCalledWith({ palette: "ocean" });
    });

    it("is a profile subpage inside the shell, without the goal or the account", () => {
        const { container } = renderSettings({
            user: { uid: "u", isAnonymous: false, displayName: null, email: null, provider: "google" },
        });
        const back = screen.getByText("Profile", { selector: "a" });

        expect(back.getAttribute("href")).toBe("/profile");
        expect(container.querySelector("[data-tabbar]")).not.toBeNull();
        expect(screen.queryByLabelText(/Goal/)).toBeNull();
        expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
    });
});
