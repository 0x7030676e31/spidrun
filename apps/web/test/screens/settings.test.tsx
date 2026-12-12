import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, fireEvent, screen } from "@solidjs/testing-library";
import type { RunRecord } from "@spidrun/core";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "../../src/App";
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
    fireEvent.change(screen.getByLabelText("Day ends at"), { target: { value: hour } });
    fireEvent.click(screen.getByRole("button", { name: "Change day end" }));
};

describe("Settings", () => {
    it("explains a rollover change inside the cooldown and saves nothing", () => {
        const { updateProfile } = renderSettings({
            profile: { rollover: [{ hour: 1, effectiveFrom: "2026-12-01" }] },
        });

        changeDayEnd("2");

        expect(screen.getByText("You can change this again on 2026-12-30")).toBeTruthy();
        expect(updateProfile).not.toHaveBeenCalled();
    });

    it("saves a valid rollover change as the new history", () => {
        const { updateProfile } = renderSettings();

        changeDayEnd("2");

        expect(updateProfile).toHaveBeenCalledWith({ rollover: [{ hour: 2, effectiveFrom: "2026-12-12" }] });
    });

    it("says when the rollover hour is already set", () => {
        const { updateProfile } = renderSettings();

        changeDayEnd("0");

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
        const size = screen.getByLabelText("Keypad size") as HTMLSelectElement;
        const scramble = screen.getByLabelText("Scramble") as HTMLSelectElement;

        expect(size.selectedOptions[0]?.textContent).toBe("Medium");
        expect([...scramble.options].map((o) => o.textContent)).toEqual([
            "Off",
            "Once per run",
            "After every digit",
        ]);
        expect(
            (screen.getByLabelText("Keypad layout") as HTMLSelectElement).selectedOptions[0]?.textContent,
        ).toBe("Phone");

        fireEvent.change(size, { target: { value: "l" } });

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

    it("clears the hint delay and the goal when the entry is blank", () => {
        const { updateProfile } = renderSettings({ profile: { hintDelaySec: 5, goal: 300 } });

        fireEvent.change(screen.getByLabelText(/Hint delay/), { target: { value: "" } });
        fireEvent.change(screen.getByLabelText(/Goal/), { target: { value: "" } });

        expect(updateProfile).toHaveBeenCalledWith({ hintDelaySec: null });
        expect(updateProfile).toHaveBeenCalledWith({ goal: null });
    });

    it("keeps the stored goal and explains a non-positive entry", () => {
        const { updateProfile } = renderSettings({ profile: { goal: 300 } });
        const input = screen.getByLabelText(/Goal/) as HTMLInputElement;

        fireEvent.change(input, { target: { value: "-5" } });

        expect(updateProfile).not.toHaveBeenCalled();
        expect(screen.getByText("Goal must be a positive number")).toBeTruthy();
        expect(input.value).toBe("300");
    });

    it("keeps the stored hint delay and goal on a malformed number entry", () => {
        const { updateProfile } = renderSettings({ profile: { hintDelaySec: 5, goal: 300 } });
        const hint = screen.getByLabelText(/Hint delay/) as HTMLInputElement;
        const goal = screen.getByLabelText(/Goal/) as HTMLInputElement;

        for (const input of [hint, goal]) {
            Object.defineProperty(input, "validity", { value: { badInput: true } });
            fireEvent.change(input, { target: { value: "" } });
        }

        expect(updateProfile).not.toHaveBeenCalled();
        expect(screen.getByText("Hint delay must be 1 to 30 seconds")).toBeTruthy();
        expect(screen.getByText("Goal must be a positive number")).toBeTruthy();
        expect(hint.value).toBe("5");
        expect(goal.value).toBe("300");
    });

    it("saves a setting from its control", () => {
        const { updateProfile } = renderSettings();

        fireEvent.change(screen.getByLabelText("Digit group"), { target: { value: "20" } });

        expect(updateProfile).toHaveBeenCalledWith({ digitGroup: 20 });
    });

    it("disables sign out without Firebase", () => {
        renderSettings({
            user: { uid: "u", isAnonymous: false, displayName: null, email: null, provider: "google" },
        });

        expect((screen.getByRole("button", { name: "Sign out" }) as HTMLButtonElement).disabled).toBe(true);
    });

    it("offers sign-out to a signed-in user", () => {
        renderSettings({
            user: { uid: "u", isAnonymous: false, displayName: null, email: null, provider: "google" },
        });

        expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
        expect(screen.queryByRole("link", { name: "Sign in to keep your runs" })).toBeNull();
    });

    it("sends a guest to sign in instead of offering sign-out, which would lose their runs", () => {
        renderSettings({
            user: { uid: "g", isAnonymous: true, displayName: null, email: null, provider: null },
        });

        expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
        expect(screen.getByRole("link", { name: "Sign in to keep your runs" }).getAttribute("href")).toBe(
            "/signin",
        );
    });

    it("switches the theme", () => {
        const { updateProfile } = renderSettings();
        const theme = screen.getByLabelText("Theme") as HTMLSelectElement;

        expect([...theme.options].map((o) => o.textContent)).toEqual(["System", "Dark", "Light"]);

        fireEvent.change(theme, { target: { value: "dark" } });

        expect(updateProfile).toHaveBeenCalledWith({ theme: "dark" });
    });
});
