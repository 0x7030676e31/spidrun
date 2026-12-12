import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, fireEvent, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "../../src/App";
import { renderWithAppState } from "../support/testAppState";

afterEach(cleanup);

function renderReference() {
    const history = createMemoryHistory();
    history.set({ value: "/reference", replace: true });

    return renderWithAppState(() => (
        <App router={(props) => <MemoryRouter history={history}>{props.children}</MemoryRouter>} />
    ));
}

describe("Reference", () => {
    it("jumps to and highlights a digit, rendering only the visible lines", () => {
        const { container } = renderReference();

        fireEvent.input(screen.getByLabelText("Jump to digit"), { target: { value: "762" } });
        fireEvent.click(screen.getByRole("button", { name: "Go" }));

        const highlighted = container.querySelectorAll("[data-highlight]");

        expect(highlighted).toHaveLength(1);
        expect(highlighted[0]?.textContent).toBe("9");
        expect(container.querySelectorAll("[data-line]").length).toBeLessThan(50);
    });

    it("rejects a position outside the digits", () => {
        const { container } = renderReference();

        fireEvent.input(screen.getByLabelText("Jump to digit"), { target: { value: "0" } });
        fireEvent.click(screen.getByRole("button", { name: "Go" }));

        expect(container.querySelector("[data-highlight]")).toBeNull();
        expect(screen.getByRole("alert").textContent).toContain("1");
    });
});
