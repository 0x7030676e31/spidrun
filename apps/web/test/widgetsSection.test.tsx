import { cleanup, fireEvent, render, screen, within } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";

import WidgetsSection from "../src/components/WidgetsSection/WidgetsSection";
import type { WidgetsPlugin } from "../src/lib/widgets";
import { pick } from "./support/pick";

afterEach(cleanup);

type Pin = WidgetsPlugin["requestPin"];

function renderSection(requestPin: Pin = vi.fn<Pin>(async () => ({ supported: true }))) {
    render(() => <WidgetsSection plugin={{ requestPin }} />);

    return requestPin;
}

const row = (name: string): HTMLElement => {
    const item = screen.getByRole("heading", { name }).closest("li");

    if (!item) {
        throw new Error(`no row for ${name}`);
    }

    return item;
};

describe("WidgetsSection", () => {
    it("lists the five widgets with an Add each", () => {
        renderSection();

        for (const name of ["Streak", "Today", "History graph", "Calendar", "Level"]) {
            expect(within(row(name)).getByRole("button", { name: `Add ${name}` })).toBeTruthy();
        }
    });

    it("asks for the measure and range before adding the History graph", async () => {
        const requestPin = renderSection();

        fireEvent.click(screen.getByRole("button", { name: "Add History graph" }));
        expect(requestPin).not.toHaveBeenCalled();

        pick("Measure", "Pace");
        pick("Range", "14 days");
        fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add" }));

        await vi.waitFor(() =>
            expect(requestPin).toHaveBeenCalledWith({ kind: "history", measure: "pace", range: 14 }),
        );
    });

    it("explains how to add when the launcher can't", async () => {
        renderSection(vi.fn<Pin>(async () => ({ supported: false })));

        fireEvent.click(screen.getByRole("button", { name: "Add Streak" }));

        expect(
            await within(row("Streak")).findByText("Long-press your home screen, then pick Widgets"),
        ).toBeTruthy();
        expect(within(row("Streak")).queryByRole("button", { name: "Add Streak" })).toBeNull();
    });

    it("confirms a placed widget", async () => {
        const requestPin = renderSection();

        fireEvent.click(screen.getByRole("button", { name: "Add Level" }));

        expect(await within(row("Level")).findByText("Added to your home screen")).toBeTruthy();
        expect(requestPin).toHaveBeenCalledWith({ kind: "level" });
    });
});
