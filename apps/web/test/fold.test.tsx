import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";

import Fold from "../src/components/Fold/Fold";

afterEach(() => {
    cleanup();
    localStorage.clear();
});

function renderGoal() {
    return render(() => (
        <Fold id="goal" title="Goal" summary="300 digits to go">
            <p>Goal details</p>
        </Fold>
    ));
}

const toggle = () => screen.getByRole("button", { name: /Goal/ });

describe("Fold", () => {
    it("starts closed with its summary shown", () => {
        renderGoal();

        expect(toggle().getAttribute("aria-expanded")).toBe("false");
        expect(screen.getByText("300 digits to go")).toBeTruthy();
        expect(screen.queryByText("Goal details")).toBeNull();
    });

    it("opens to show its content in place of the summary, and closes again", () => {
        renderGoal();

        fireEvent.click(toggle());

        expect(toggle().getAttribute("aria-expanded")).toBe("true");
        expect(screen.getByText("Goal details")).toBeTruthy();
        expect(screen.queryByText("300 digits to go")).toBeNull();

        fireEvent.click(toggle());

        expect(screen.queryByText("Goal details")).toBeNull();
    });

    it("remembers being open on this device", () => {
        renderGoal();
        fireEvent.click(toggle());
        cleanup();

        renderGoal();

        expect(screen.getByText("Goal details")).toBeTruthy();
    });

    it("keeps its heading for screen readers", () => {
        renderGoal();

        expect(screen.getByRole("heading", { name: /Goal/ })).toBeTruthy();
    });
});
