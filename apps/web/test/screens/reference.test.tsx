import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, fireEvent, screen } from "@solidjs/testing-library";
import { createPiDigits } from "@spidrun/core";
import piText from "@spidrun/core/data/pi-100k.txt?raw";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "../../src/App";
import Reference from "../../src/screens/Reference";
import { renderWithAppState } from "../support/testAppState";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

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

    it("sizes rows to the width", () => {
        const { container } = renderWithAppState(() => <Reference rowLength={30} />);
        const labels = [...container.querySelectorAll("[data-line]")]
            .slice(0, 3)
            .map((line) => line.querySelector("[data-label]")?.textContent);

        expect(labels).toEqual(["1", "31", "61"]);
        expect(container.querySelector('[data-line="1"] [data-pos]')?.getAttribute("data-pos")).toBe("31");
    });

    it("jumps to the last digits with short rows", () => {
        const { container } = renderWithAppState(() => <Reference rowLength={30} />);

        fireEvent.input(screen.getByLabelText("Jump to digit"), { target: { value: "100000" } });
        fireEvent.click(screen.getByRole("button", { name: "Go" }));

        const row = container.querySelector("[data-highlight]")?.closest("[data-line]");

        expect(row?.querySelector("[data-label]")?.textContent).toBe("99991");
        expect(container.querySelector("[data-highlight]")?.getAttribute("data-pos")).toBe("100000");
    });

    it("shows no leading 3", () => {
        const { container } = renderReference();

        expect(container.querySelector("[data-leading]")).toBeNull();
        expect([...container.querySelectorAll("span")].some((el) => el.textContent === "3.")).toBe(false);
    });

    it("measures the row length once the digits arrive", () => {
        // 400 px wide with 10 px characters: after the 4ch lead and the 6ch labels, two groups of ten fit.
        vi.stubGlobal(
            "ResizeObserver",
            class {
                constructor(private readonly callback: () => void) {}

                observe(): void {
                    this.callback();
                }

                disconnect(): void {}
            },
        );
        vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(400);
        vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 100 } as DOMRect);

        const { container, setPi } = renderWithAppState(() => <Reference />, { pi: undefined });

        setPi(pi);

        expect(container.querySelector('[data-line="1"] [data-label]')?.textContent).toBe("21");
    });

    it("leaves room for the row's label, padding and gaps", () => {
        // 350 px wide, 10 px characters: the digits start 120 px in and 12 px of padding close the row,
        // which leaves 218 px, one group of ten with its gap.
        let resize = (): void => {};

        vi.stubGlobal(
            "ResizeObserver",
            class {
                constructor(callback: () => void) {
                    resize = callback;
                }

                observe(): void {}

                disconnect(): void {}
            },
        );
        vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(350);
        vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockReturnValue(120);
        vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 100 } as DOMRect);

        const { container } = renderWithAppState(() => <Reference />);
        const line = container.querySelector<HTMLElement>("[data-line]");

        line?.style.setProperty("padding-right", "12px");
        resize();

        expect(container.querySelector('[data-line="1"] [data-label]')?.textContent).toBe("11");
    });

    it("renumbers the digits when the row length changes", () => {
        let resize = (): void => {};
        let width = 2000;

        vi.stubGlobal(
            "ResizeObserver",
            class {
                constructor(callback: () => void) {
                    resize = callback;
                }

                observe(): void {
                    resize();
                }

                disconnect(): void {}
            },
        );
        vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => width);
        vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockReturnValue(100);
        vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 100 } as DOMRect);

        const { container } = renderWithAppState(() => <Reference />);

        width = 400;
        resize();

        const second = container.querySelector('[data-line="1"]');

        expect(second?.querySelector("[data-pos]")?.getAttribute("data-pos")).toBe("21");
        expect(second?.querySelector('[data-pos="30"]')?.hasAttribute("data-gap")).toBe(true);
        expect(second?.querySelector('[data-pos="29"]')?.hasAttribute("data-gap")).toBe(false);
    });
});
