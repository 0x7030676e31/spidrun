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
        const points = [...container.querySelectorAll("circle[data-point]")];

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

    it("marks a point whose key was already visited", () => {
        const { container } = render(() => <PatternView digits="1213" grid={keypadGrid("phone")} />);

        expect(
            [...container.querySelectorAll("circle[data-point]")].map((p) => p.hasAttribute("data-repeat")),
        ).toEqual([false, false, true, false]);
    });
});
