import { cleanup, fireEvent, render, screen, within } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";

import WidgetsSection from "../src/components/WidgetsSection/WidgetsSection";
import type { WidgetKind, WidgetsPlugin } from "../src/lib/widgets";
import { pick } from "./support/pick";

afterEach(cleanup);

type Pin = WidgetsPlugin["requestPin"];

type PlacedListener = (kind: WidgetKind) => void;

let placed: PlacedListener = () => {};

/** Reports a widget the launcher placed, as the native pin callback does. */
const place = (kind: WidgetKind): void => {
    placed(kind);
};

function renderSection(requestPin: Pin = vi.fn<Pin>(async () => ({ supported: true }))) {
    const onPlaced = (listener: PlacedListener): (() => void) => {
        placed = listener;

        return () => {
            placed = () => {};
        };
    };

    render(() => <WidgetsSection plugin={{ requestPin }} onPlaced={onPlaced} />);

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

    it("confirms a widget once the launcher places it", async () => {
        const requestPin = renderSection();

        fireEvent.click(screen.getByRole("button", { name: "Add Level" }));
        await vi.waitFor(() => expect(requestPin).toHaveBeenCalledWith({ kind: "level" }));

        expect(within(row("Level")).queryByText("Added to your home screen")).toBeNull();

        place("level");

        expect(await within(row("Level")).findByText("Added to your home screen")).toBeTruthy();
    });

    it("says nothing when the person cancels the launcher's sheet", async () => {
        const requestPin = renderSection();

        fireEvent.click(screen.getByRole("button", { name: "Add Level" }));
        await vi.waitFor(() => expect(requestPin).toHaveBeenCalled());
        await Promise.resolve();

        expect(screen.queryByText("Added to your home screen")).toBeNull();
    });

    it("lets the confirmation go after a few seconds", async () => {
        vi.useFakeTimers();

        try {
            renderSection();
            place("streak");

            expect(within(row("Streak")).getByText("Added to your home screen")).toBeTruthy();

            vi.advanceTimersByTime(5000);

            expect(within(row("Streak")).queryByText("Added to your home screen")).toBeNull();
        } finally {
            vi.useRealTimers();
        }
    });
});
