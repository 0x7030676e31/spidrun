import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import CountUp from "../src/components/Reveal/CountUp";
import Reveal, { REVEAL_MS } from "../src/components/Reveal/Reveal";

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

    it("shows the end state at once with reduced motion", () => {
        stubMotion(true);
        const { root } = renderResults();

        expect(root.hasAttribute("data-revealing")).toBe(false);
        expect(screen.getByRole("heading").textContent).toBe("250");
    });
});
