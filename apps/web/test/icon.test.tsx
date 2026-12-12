import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";

import Icon, { ICON_NAMES } from "../src/components/Icon/Icon";

afterEach(cleanup);

describe("Icon", () => {
    it("renders every icon as a decorative svg with shapes", () => {
        expect(ICON_NAMES.length).toBeGreaterThanOrEqual(21);

        for (const name of ICON_NAMES) {
            const { container, unmount } = render(() => <Icon name={name} />);
            const svg = container.querySelector('svg[aria-hidden="true"]');

            expect(svg, name).not.toBeNull();
            expect(svg?.querySelectorAll("path, circle, rect, line").length, name).toBeGreaterThan(0);

            unmount();
        }
    });
});
