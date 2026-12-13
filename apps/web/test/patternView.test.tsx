import { cleanup, render } from "@solidjs/testing-library";
import { keypadGrid } from "@spidrun/core";
import { afterEach, describe, expect, it } from "vitest";

import PatternView from "../src/components/PatternView/PatternView";

afterEach(cleanup);

const CELL = 40;
const center = (index: number): number => index * CELL + CELL / 2;

describe("PatternView", () => {
    it("draws one point per digit at its key on the phone grid", () => {
        const { container } = render(() => <PatternView digits="159" grid={keypadGrid("phone")} />);
        const points = [...container.querySelectorAll("[data-point]")];

        expect(points.map((p) => [Number(p.getAttribute("cx")), Number(p.getAttribute("cy"))])).toEqual([
            [center(0), center(0)],
            [center(1), center(1)],
            [center(2), center(2)],
        ]);
        expect(container.querySelector("polyline")?.getAttribute("points")).toBe("20,20 60,60 100,100");
    });

    it("numbers the points in typing order", () => {
        const { container } = render(() => <PatternView digits="159" grid={keypadGrid("phone")} />);

        expect([...container.querySelectorAll("text")].map((t) => t.textContent)).toEqual(["1", "2", "3"]);
    });

    it("marks a key visited more than once", () => {
        const { container } = render(() => <PatternView digits="1213" grid={keypadGrid("phone")} />);

        expect(
            [...container.querySelectorAll("[data-point]")].map((p) => p.hasAttribute("data-repeat")),
        ).toEqual([true, false, false]);
    });

    it("puts every number on its key, so none hides another", () => {
        const labels = (digits: string) => {
            const { container } = render(() => <PatternView digits={digits} grid={keypadGrid("phone")} />);
            const found = [...container.querySelectorAll("text")].map((t) => t.textContent);
            cleanup();

            return found;
        };

        expect(labels("5505")).toEqual(["1,2,4", "3"]);
        expect(labels("664")).toEqual(["1,2", "3"]);
        expect(labels("1213")).toEqual(["1,3", "2", "4"]);
    });
});
