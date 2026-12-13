import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";

import Badge from "../src/components/Badge/Badge";

afterEach(cleanup);

describe("Badge", () => {
    it("draws nothing under the number before the first gem", () => {
        const { container } = render(() => <Badge level={1} size={64} />);

        expect(container.querySelectorAll("[data-badge] > path")).toHaveLength(3);
    });

    it("draws one gem per gem the level has earned", () => {
        const { container } = render(() => <Badge level={40} size={64} />);

        expect(container.querySelectorAll("[data-badge] > path")).toHaveLength(4);
    });
});
