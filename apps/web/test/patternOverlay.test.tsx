import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";

import PatternOverlay from "../src/components/PatternOverlay/PatternOverlay";

afterEach(cleanup);

function overlay(digits: string, lit: number, typed: number) {
    const { container } = render(() => (
        <div>
            <div>
                <PatternOverlay digits={digits} from={1} lit={lit} typed={typed} />
            </div>
        </div>
    ));
    const lit_ = () => [...container.querySelectorAll("circle[data-lit]")];

    return { container, lit: lit_, indices: () => lit_().map((c) => Number(c.getAttribute("data-index"))) };
}

describe("PatternOverlay", () => {
    it("lifts at absolute boundaries in a replay, even across repeated digits", () => {
        const { container } = render(() => (
            <PatternOverlay digits="12334" from={8} breaks={[10]} lit={4} typed={0} />
        ));
        expect(container.querySelectorAll("line")).toHaveLength(2);
        expect(container.querySelectorAll("[data-repeat]")).toHaveLength(0);
    });
    it("lights a trail of the last four keys while the pattern plays", () => {
        const { indices, container } = overlay("1234567890", 7, 0);

        expect(indices()).toEqual([3, 4, 5, 6]);
        expect(container.querySelector("[data-current]")?.getAttribute("data-index")).toBe("6");
        expect(container.querySelectorAll("circle[data-fading]")).toHaveLength(1);
    });

    it("joins only the keys in the trail", () => {
        const { container } = overlay("1234567890", 7, 0);

        expect(container.querySelectorAll("line:not([data-fading])")).toHaveLength(3);
    });

    it("while typing shows the key just typed and the next three", () => {
        const { indices, container } = overlay("1234567890", 10, 5);

        expect(indices()).toEqual([4, 5, 6, 7]);
        expect(container.querySelector("circle[data-typed][data-lit]")?.getAttribute("data-index")).toBe("4");
        expect(container.querySelector("[data-current]")?.getAttribute("data-index")).toBe("5");
    });

    it("shows where to start once the whole pattern has played", () => {
        expect(overlay("1234567890", 10, 0).indices()).toEqual([0, 1, 2]);
    });

    it("rings a key used again once, never wider", () => {
        const { lit } = overlay("3383", 4, 1);

        expect(lit().map((c) => c.hasAttribute("data-repeat"))).toEqual([false, true, false, true]);
        expect(lit()[3]?.getAttribute("r")).toBe(lit()[1]?.getAttribute("r"));
    });
});
