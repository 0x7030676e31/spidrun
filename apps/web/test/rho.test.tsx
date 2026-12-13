import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";

import Rho, { RHO_MOODS } from "../src/components/Rho/Rho";

afterEach(cleanup);

describe("Rho", () => {
    it.each(RHO_MOODS)("draws the %s mood as decoration", (mood) => {
        const { container } = render(() => <Rho mood={mood} size={64} />);
        const svg = container.querySelector("svg");

        expect(svg?.getAttribute("data-mood")).toBe(mood);
        expect(svg?.getAttribute("aria-hidden")).toBe("true");
        expect(svg?.getAttribute("width")).toBe("64");
    });

    it("throws confetti only when celebrating", () => {
        const cheer = render(() => <Rho mood="cheer" size={64} />);

        expect(cheer.container.querySelector("[data-rho-confetti]")).not.toBeNull();

        cleanup();
        const happy = render(() => <Rho mood="happy" size={64} />);

        expect(happy.container.querySelector("[data-rho-confetti]")).toBeNull();
    });
});
