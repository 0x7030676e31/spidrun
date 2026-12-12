import { cleanup, render } from "@solidjs/testing-library";
import type { Entry } from "@spidrun/core";
import { afterEach, describe, expect, it } from "vitest";

import DigitList from "../src/components/DigitList/DigitList";

afterEach(cleanup);

function entries(count: number, from = 1, correct = true): Entry[] {
    return Array.from({ length: count }, (_, i) => ({ pos: from + i, digit: i % 10, correct, t: i }));
}

describe("DigitList", () => {
    it("renders a group per ten positions", () => {
        const { container } = render(() => <DigitList entries={entries(25)} group={10} />);

        expect(container.querySelectorAll("[data-group]")).toHaveLength(3);
    });

    it("starts a new line at position 101", () => {
        const { container } = render(() => <DigitList entries={entries(130)} group={10} />);
        const lines = container.querySelectorAll("[data-line]");

        expect(lines).toHaveLength(2);
        expect(lines[1]?.querySelector("[data-pos]")?.getAttribute("data-pos")).toBe("101");
    });

    it("aligns groups to absolute positions when the run starts mid-pi", () => {
        const { container } = render(() => <DigitList entries={entries(15, 6)} group={10} />);

        expect(container.querySelectorAll("[data-group]")).toHaveLength(2);
    });

    it("marks the entry reaching 20 and 100 correct digits", () => {
        const list = entries(100);
        const { container } = render(() => <DigitList entries={list} group={10} />);

        expect(container.querySelector('[data-pos="20"]')?.getAttribute("data-tier")).toBe("20");
        expect(container.querySelector('[data-pos="100"]')?.getAttribute("data-tier")).toBe("100");
        expect(container.querySelector('[data-pos="21"]')?.hasAttribute("data-tier")).toBe(false);
    });

    it("flags wrong entries and never tiers them", () => {
        const { container } = render(() => <DigitList entries={entries(20, 1, false)} group={10} />);

        expect(container.querySelectorAll("[data-wrong]")).toHaveLength(20);
        expect(container.querySelector("[data-tier]")).toBeNull();
    });

    it("renders the runway buffer as pending", () => {
        const { container } = render(() => <DigitList entries={entries(3)} buffer={[1, 2]} group={10} />);
        const pending = container.querySelectorAll("[data-pending]");

        expect(pending).toHaveLength(2);
        expect(pending[0]?.getAttribute("data-pos")).toBe("4");
    });

    it("positions the buffer from the cursor when there are no entries", () => {
        const { container } = render(() => (
            <DigitList entries={[]} cursor={501} buffer={[1, 2, 3]} group={10} />
        ));
        const pending = container.querySelectorAll("[data-pending]");

        expect(pending[0]?.getAttribute("data-pos")).toBe("501");
        expect(pending[2]?.getAttribute("data-pos")).toBe("503");
        expect(container.querySelectorAll("[data-group]")).toHaveLength(1);
        expect(container.querySelectorAll("[data-line]")).toHaveLength(1);
    });

    it("renders the hint after the last digit", () => {
        const { container } = render(() => <DigitList entries={entries(3)} hint={7} group={10} />);

        expect(container.querySelector("[data-hint]")?.textContent).toBe("7");
    });

    it("shows the leading 3. only when the list starts at digit 1", () => {
        const first = render(() => <DigitList entries={entries(3)} group={10} showLeadingThree />);
        expect(first.container.querySelector("[data-leading]")?.textContent).toBe("3.");
        cleanup();

        const mid = render(() => <DigitList entries={entries(3, 5)} group={10} showLeadingThree />);
        expect(mid.container.querySelector("[data-leading]")).toBeNull();
    });

    it("labels each hundred with a divider before every line after the first", () => {
        const { container } = render(() => <DigitList entries={entries(250)} group={10} />);
        const dividers = [...container.querySelectorAll("[data-divider]")];

        expect(dividers.map((d) => d.getAttribute("data-divider"))).toEqual(["100", "200"]);
        expect(dividers.map((d) => d.textContent)).toEqual(["100", "200"]);
        expect(container.firstElementChild?.firstElementChild?.hasAttribute("data-divider")).toBe(false);
    });

    it("labels the hundreds up to 3,400 in a 3,500 digit run", () => {
        const { container } = render(() => <DigitList entries={entries(3500)} group={10} />);
        const dividers = container.querySelectorAll("[data-divider]");

        expect(dividers).toHaveLength(34);
        expect(dividers[33]?.textContent).toBe("3400");
    });

    it("marks a divider reached only when that position was typed correctly", () => {
        const list = entries(150);
        const missed = list[99];

        if (missed) {
            missed.correct = false;
        }

        const { container } = render(() => <DigitList entries={entries(250)} group={10} />);
        expect(container.querySelector('[data-divider="100"]')?.hasAttribute("data-reached")).toBe(true);
        cleanup();

        const other = render(() => <DigitList entries={list} group={10} />);
        expect(other.container.querySelector('[data-divider="100"]')?.hasAttribute("data-reached")).toBe(
            false,
        );
    });

    it("gives every line a gutter so all lines start in the same column", () => {
        const { container } = render(() => <DigitList entries={entries(250)} group={10} showLeadingThree />);
        const lines = container.querySelectorAll("[data-line]");

        expect(container.querySelectorAll("[data-gutter]")).toHaveLength(lines.length);
        expect(lines[0]?.querySelector("[data-gutter]")?.textContent).toBe("3.");
        expect(lines[1]?.querySelector("[data-gutter]")?.textContent).toBe("");
    });
});
