import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import CountUp from "../src/components/Reveal/CountUp";
import Reveal, { REVEAL_MS, REVEAL_PART_MS, REVEAL_START_MS } from "../src/components/Reveal/Reveal";

function stubMotion(reduce: boolean): void {
    vi.stubGlobal("matchMedia", (query: string) => ({
        matches: reduce && query.includes("reduce"),
        media: query,
    }));
}

function renderResults(onAgain = vi.fn()) {
    const view = render(() => (
        <Reveal>
            <h1 data-result="digits">
                <CountUp value={250} />
            </h1>
            <p data-reveal>Stat</p>
            <p data-reveal>Splits</p>
            <button type="button" onClick={onAgain}>
                Again
            </button>
        </Reveal>
    ));
    const root = view.container.firstElementChild as HTMLElement;

    return { ...view, root, onAgain };
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe("Reveal", () => {
    it("staggers the marked parts and counts the number up while it plays", () => {
        stubMotion(false);
        const { root } = renderResults();
        const parts = [...root.querySelectorAll<HTMLElement>("[data-reveal]")];

        expect(root.hasAttribute("data-revealing")).toBe(true);
        expect(parts.map((part) => part.style.getPropertyValue("--i"))).toEqual(["0", "1"]);
        expect(screen.getByRole("heading").textContent).not.toBe("250");

        vi.advanceTimersByTime(REVEAL_MS);

        expect(root.hasAttribute("data-revealing")).toBe(false);
        expect(screen.getByRole("heading").textContent).toBe("250");
    });

    it("skips to the end on the first tap without acting, then acts on the next", () => {
        stubMotion(false);
        const { root, onAgain } = renderResults();

        fireEvent.click(screen.getByRole("button", { name: "Again" }));

        expect(onAgain).not.toHaveBeenCalled();
        expect(root.hasAttribute("data-revealing")).toBe(false);
        expect(screen.getByRole("heading").textContent).toBe("250");

        fireEvent.click(screen.getByRole("button", { name: "Again" }));

        expect(onAgain).toHaveBeenCalledTimes(1);
    });

    it("spaces the parts so the last one is in before the reveal ends", () => {
        stubMotion(false);
        const { container } = render(() => (
            <Reveal>
                {Array.from({ length: 7 }, (_, i) => (
                    <p data-reveal>{i}</p>
                ))}
            </Reveal>
        ));
        const root = container.firstElementChild as HTMLElement;
        const step = Number.parseFloat(root.style.getPropertyValue("--step"));

        expect(REVEAL_START_MS + 6 * step + REVEAL_PART_MS).toBeLessThanOrEqual(REVEAL_MS);
    });

    it("skips on a tap anywhere on the page, without acting on it", () => {
        stubMotion(false);
        const outside = vi.fn();
        const button = document.createElement("button");
        button.addEventListener("click", outside);
        document.body.append(button);
        const { root } = renderResults();

        fireEvent.click(button);

        expect(outside).not.toHaveBeenCalled();
        expect(root.hasAttribute("data-revealing")).toBe(false);
        button.remove();
    });

    it("ignores the end of a tap that began before the results appeared", () => {
        stubMotion(false);
        const { root, onAgain } = renderResults();
        const again = screen.getByRole("button", { name: "Again" });

        fireEvent.click(again, { detail: 1 });

        expect(onAgain).not.toHaveBeenCalled();
        expect(root.hasAttribute("data-revealing")).toBe(true);

        fireEvent.pointerDown(again);
        fireEvent.click(again, { detail: 1 });

        expect(onAgain).not.toHaveBeenCalled();
        expect(root.hasAttribute("data-revealing")).toBe(false);
    });

    it("shows the end state at once with reduced motion", () => {
        stubMotion(true);
        const { root } = renderResults();

        expect(root.hasAttribute("data-revealing")).toBe(false);
        expect(screen.getByRole("heading").textContent).toBe("250");
    });
});
