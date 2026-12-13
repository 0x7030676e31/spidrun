import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, fireEvent, screen } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../src/App";
import { setStatusBarHidden, statusBarHidden } from "../src/lib/statusBar";
import { renderWithAppState } from "./support/testAppState";

const plugin = vi.hoisted(() => ({ hide: vi.fn(async () => {}), show: vi.fn(async () => {}) }));
const native = vi.hoisted(() => ({ value: true }));

vi.mock("@capacitor/status-bar", () => ({ StatusBar: plugin, Style: { Dark: "DARK", Light: "LIGHT" } }));
vi.mock("../src/lib/platform", async (original) => ({
    ...(await original<typeof import("../src/lib/platform")>()),
    isNative: () => native.value,
}));

beforeEach(() => {
    native.value = true;
});

afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.clearAllMocks();
});

function renderSettings() {
    const history = createMemoryHistory();
    history.set({ value: "/settings", replace: true });

    return renderWithAppState(() => (
        <App router={(props) => <MemoryRouter history={history}>{props.children}</MemoryRouter>} />
    ));
}

describe("the phone's status bar", () => {
    it("is hidden unless turned back on, and remembers the choice", () => {
        expect(statusBarHidden()).toBe(true);

        setStatusBarHidden(false);

        expect(statusBarHidden()).toBe(false);
        expect(plugin.show).toHaveBeenCalledTimes(1);

        setStatusBarHidden(true);

        expect(statusBarHidden()).toBe(true);
        expect(plugin.hide).toHaveBeenCalledTimes(1);
    });

    it("can be shown again from Settings in the app", () => {
        renderSettings();
        const check = screen.getByRole("checkbox", {
            name: "Hide the phone's status bar",
        }) as HTMLInputElement;

        expect(check.checked).toBe(true);

        fireEvent.click(check);

        expect(check.checked).toBe(false);
        expect(plugin.show).toHaveBeenCalled();
    });

    it("is not offered on the web", () => {
        native.value = false;
        renderSettings();

        expect(screen.queryByRole("checkbox", { name: "Hide the phone's status bar" })).toBeNull();
    });
});
