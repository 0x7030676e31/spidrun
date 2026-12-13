import { cleanup, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";

import MeterBar from "../src/components/MeterBar/MeterBar";

afterEach(cleanup);

describe("MeterBar", () => {
    it("reports the true time left and marks it low under a quarter", () => {
        const [value, setValue] = createSignal(0.6);
        render(() => <MeterBar value={value} />);
        const bar = screen.getByRole("progressbar", { name: "Time left" });

        expect(bar.getAttribute("aria-valuenow")).toBe("60");
        expect(bar.hasAttribute("data-low")).toBe(false);

        setValue(0.2);

        expect(bar.getAttribute("aria-valuenow")).toBe("20");
        expect(bar.hasAttribute("data-low")).toBe(true);
    });
});
