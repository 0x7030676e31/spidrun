import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, fireEvent, screen, within } from "@solidjs/testing-library";
import type { RunRecord } from "@spidrun/core";
import { afterEach, describe, expect, it, vi } from "vitest";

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
        const version = within(screen.getByRole("main")).getByRole("link", { name: /^v\d/ });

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

        fireEvent.click(selectButton("Zero"));
        expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
            "Middle",
            "Left",
            "Right",
            "Stretched",
        ]);
        fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });

        pick("Keypad size", "Large");

        expect(updateProfile).toHaveBeenCalledWith({ keypadSize: "l" });
    });

    it("leaves the Ranked idle timeout, Practice's options and the learning chunk to their own screens", () => {
        renderSettings();

        expect(screen.queryByLabelText(/Idle timeout/)).toBeNull();
        expect(screen.queryByLabelText(/Hint delay/)).toBeNull();
        expect(screen.queryByLabelText("Frontier chunk")).toBeNull();
        expect(screen.queryByText("Scramble")).toBeNull();
    });

    it("previews the keypad as set", () => {
        const { container } = renderSettings({
            profile: { keyShape: "wide", zero: "left", swapActions: true, inputStyle: "runway" },
        });
        const preview = container.querySelector("[data-keypad-preview]") as HTMLElement;
        const key = (name: string) => within(preview).getByRole("button", { name }) as HTMLElement;

        expect(preview.querySelector("[data-shape]")?.getAttribute("data-shape")).toBe("wide");
        expect([key("0"), key("Submit"), key("Backspace")].map((k) => k.style.gridColumn)).toEqual([
            "1",
            "2",
            "3",
        ]);
    });

    it("updates the preview as the options change", () => {
        const { container } = renderSettings();

        pick("Key shape", "Stretched");

        expect(
            container.querySelector("[data-keypad-preview] [data-shape]")?.getAttribute("data-shape"),
        ).toBe("wide");
    });

    it("stretches a zero alone on its row, as Ranked shows it in the classic style", () => {
        const { container } = renderSettings({ profile: { zero: "wide" } });
        const preview = container.querySelector("[data-keypad-preview]") as HTMLElement;

        expect((within(preview).getByRole("button", { name: "0" }) as HTMLElement).style.gridColumn).toBe(
            "1 / -1",
        );
        expect(within(preview).queryByRole("button", { name: "Backspace" })).toBeNull();
    });

    it("checks digits typed on the preview against pi, with delete and start over", () => {
        const { container } = renderSettings({ profile: { inputStyle: "runway" } });
        const preview = container.querySelector("[data-keypad-preview]") as HTMLElement;
        const press = (name: string) =>
            fireEvent.pointerDown(within(preview).getByRole("button", { name }), {
                button: 0,
                pointerType: "touch",
            });
        const typed = () =>
            [...container.querySelectorAll("[data-try] [data-digit]")].map(
                (d) => `${d.textContent}${d.hasAttribute("data-wrong") ? "x" : ""}`,
            );

        press("1");
        press("4");
        press("2");

        expect(typed()).toEqual(["1", "4", "2x"]);

        press("Backspace");
        press("1");

        expect(typed()).toEqual(["1", "4", "1"]);

        press("Submit");

        expect(typed()).toEqual([]);

        press("1");
        fireEvent.click(within(preview).getByRole("button", { name: "Clear" }));

        expect(typed()).toEqual([]);
    });

    it("hides the timer during runs when switched off", () => {
        const { updateProfile } = renderSettings();

        fireEvent.click(screen.getByRole("checkbox", { name: "Show the timer" }));

        expect(updateProfile).toHaveBeenCalledWith({ timer: "end" });
    });

    it("previews only the settled vibration level", () => {
        const vibrate = vi.fn();
        Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
        try {
            renderSettings();
            const slider = screen.getByRole("slider", { name: "Vibration" });
            for (const value of ["1", "2", "3", "0"]) {
                fireEvent.input(slider, { target: { value } });
                fireEvent.change(slider, { target: { value } });
            }
            expect(vibrate.mock.calls).toEqual([[20], [40], [70]]);
        } finally {
            Reflect.deleteProperty(navigator, "vibrate");
        }
    });

    it("sets volume and vibration with sliders", () => {
        const { updateProfile } = renderSettings();
        const vibration = screen.getByRole("slider", { name: "Vibration" });

        fireEvent.input(screen.getByRole("slider", { name: "Volume" }), { target: { value: "0" } });
        fireEvent.input(vibration, { target: { value: "3" } });

        expect(updateProfile).toHaveBeenCalledWith({ volume: 0 });
        expect(updateProfile).toHaveBeenCalledWith({ vibration: 3 });
        expect(vibration.getAttribute("aria-valuetext")).toBe("Strong");
    });

    it("explains what the keypad and run options do", () => {
        renderSettings();

        expect(screen.getByText(/Runway lets you type a few digits/)).toBeTruthy();
        expect(screen.getByText(/fill the width/)).toBeTruthy();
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
