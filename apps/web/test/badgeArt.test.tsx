import { render } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";

import Badge from "../src/components/Badge/Badge";
import { BANDS, FRAMES } from "../src/components/Badge/badgeArt";

describe("Badge", () => {
    it("draws its frame and band from the shared badge art", () => {
        const { container } = render(() => <Badge level={214} size={64} />);
        const paths = [...container.querySelectorAll("path")].map((p) => p.getAttribute("d"));

        expect(paths).toContain(FRAMES.hexagon);
        expect(container.innerHTML).toContain(BANDS[1]);
    });
});
