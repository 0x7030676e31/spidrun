import { cleanup, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";

import Badge from "../src/components/Badge/Badge";

afterEach(cleanup);

describe("Badge", () => {
    it("engraves the exact level in a high-rank gem at widget size", () => {
        const { container } = render(() => <Badge level={1000} size={44} />);
        const gem = screen.getByRole("img", { name: "Level 1000 badge" });

        expect(gem.getAttribute("data-cut")).toBe("10");
        expect(container.querySelector("[data-engraved-level]")?.textContent).toBe("1000");
        expect(container.querySelector("[data-engraving-edge]")?.textContent).toBe("1000");
    });

    it("marks the type of celebration when one is requested", () => {
        const { container } = render(() => <Badge level={1100} size={40} celebrate="cut" />);

        expect(container.querySelector("[data-badge-up]")?.getAttribute("data-badge-up")).toBe("cut");
    });
});
