import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, fireEvent, screen } from "@solidjs/testing-library";
import { createPiDigits } from "@spidrun/core";
import piText from "@spidrun/core/data/pi-100k.txt?raw";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "../../src/App";
import { renderWithAppState } from "../support/testAppState";

afterEach(cleanup);

const pi = createPiDigits(piText.trim());

const digitAt = (container: HTMLElement, pos: number): string | null | undefined =>
    container.querySelector(`[data-pos="${pos}"]`)?.textContent;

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

    it("renders every digit at its own position across line boundaries", () => {
        const { container } = renderReference();
        const line0 = container.querySelector('[data-line="0"]');

        expect(line0?.querySelectorAll("[data-pos]")).toHaveLength(100);
        expect(digitAt(container, 1)).toBe("1");
        expect(digitAt(container, 100)).toBe(String(pi.at(100)));
        expect(digitAt(container, 101)).toBe(String(pi.at(101)));
        expect(container.querySelector('[data-line="1"] [data-pos]')?.getAttribute("data-pos")).toBe("101");

        fireEvent.input(screen.getByLabelText("Jump to digit"), { target: { value: "762" } });
        fireEvent.click(screen.getByRole("button", { name: "Go" }));

        expect(digitAt(container, 761)).toBe(String(pi.at(761)));
        expect(digitAt(container, 761)).not.toBe("9");
    });

    it("rejects a position outside the digits", () => {
        const { container } = renderReference();

        fireEvent.input(screen.getByLabelText("Jump to digit"), { target: { value: "0" } });
        fireEvent.click(screen.getByRole("button", { name: "Go" }));

        expect(container.querySelector("[data-highlight]")).toBeNull();
        expect(screen.getByRole("alert").textContent).toContain("1");
    });
});
