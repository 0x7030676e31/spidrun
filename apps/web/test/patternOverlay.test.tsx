import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";

import PatternOverlay from "../src/components/PatternOverlay/PatternOverlay";

afterEach(cleanup);

describe("PatternOverlay", () => {
    it("rings a key used again, wider each time", () => {
        const { container } = render(() => (
            <div>
                <div>
                    <PatternOverlay digits="3383" from={1} lit={4} typed={0} />
                </div>
            </div>
        ));
        const points = [...container.querySelectorAll("circle")];

        expect(points.map((c) => c.getAttribute("data-repeat"))).toEqual([null, "1", null, "2"]);
        expect(Number(points[3]?.getAttribute("r"))).toBeGreaterThan(Number(points[1]?.getAttribute("r")));
    });
});
