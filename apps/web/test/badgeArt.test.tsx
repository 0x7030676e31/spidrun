import { render } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";

import Badge from "../src/components/Badge/Badge";
import { BANDS, CUT_POINTS, gemGeometry } from "../src/components/Badge/badgeArt";

describe("Badge", () => {
    it("extends the opal rim outward while keeping the engraving face", () => {
        const regular = gemGeometry(10, false);
        const opal = gemGeometry(10, true);

        expect(opal.at(-1)).toEqual(regular.at(-1));
        expect(opal.some(({ paint }) => paint === "rimBlue")).toBe(true);
        expect(opal[1]?.path).not.toBe(regular[1]?.path);
    });

    it("adds a highlight at the first new cut and lights more of the rim at later cuts", () => {
        const coverage = CUT_POINTS.map((outline, cut) => {
            const edges = outline.split(" ").length;
            const lit = gemGeometry(cut, cut === 10).filter((layer) =>
                ["rimLight", "rimCool", "rimBlue"].some((paint) => paint === layer.paint),
            ).length;

            return lit / edges;
        });

        expect(coverage[0]).toBe(0);
        expect(coverage[10]).toBe(1);

        for (let cut = 1; cut <= 10; cut++) {
            expect(coverage[cut]).toBeGreaterThan(coverage[cut - 1] ?? 0);
        }
    });

    it("draws its shape and band from the shared badge art", () => {
        const { container } = render(() => <Badge level={214} size={64} />);
        const paths = [...container.querySelectorAll("path")].map((p) => p.getAttribute("d"));

        expect(paths).toContain(gemGeometry(2, false)[0]?.path);
        expect(container.innerHTML).toContain(BANDS[1]);
    });
});
