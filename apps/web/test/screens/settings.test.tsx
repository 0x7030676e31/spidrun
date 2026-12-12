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

    it("saves the idle timeout in whole minutes, clamped by core", () => {
        const { updateProfile } = renderSettings();

        fireEvent.change(screen.getByLabelText("Idle timeout (minutes)"), { target: { value: "99" } });

        expect(updateProfile).toHaveBeenCalledWith({ idleTimeoutMs: 15 * 60_000 });
    });

    it("saves a setting from its control", () => {
        const { updateProfile } = renderSettings();

        fireEvent.change(screen.getByLabelText("Digit group"), { target: { value: "20" } });

        expect(updateProfile).toHaveBeenCalledWith({ digitGroup: 20 });
    });

    it("disables sign out without Firebase", () => {
        renderSettings();

        expect((screen.getByRole("button", { name: "Sign out" }) as HTMLButtonElement).disabled).toBe(true);
    });
});
