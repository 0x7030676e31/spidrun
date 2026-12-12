import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "../../src/App";
import { renderWithAppState } from "../support/testAppState";

afterEach(cleanup);

describe("Train", () => {
    it("links to practice, sequence and review", () => {
        const history = createMemoryHistory();
        history.set({ value: "/train", replace: true });
        renderWithAppState(() => (
            <App router={(props) => <MemoryRouter history={history}>{props.children}</MemoryRouter>} />
        ));

        const main = screen.getByRole("main");
        const hrefs = [...main.querySelectorAll("a")].map((a) => a.getAttribute("href"));

        expect(hrefs).toEqual(["/practice", "/sequence", "/review"]);
    });

    it.each(["/practice", "/sequence", "/review"])("leads back to Train from %s", async (path) => {
        const history = createMemoryHistory();
        history.set({ value: path, replace: true });
        renderWithAppState(() => (
            <App router={(props) => <MemoryRouter history={history}>{props.children}</MemoryRouter>} />
        ));

        const back = await screen.findByRole("link", { name: "Train" });

        expect(back.getAttribute("href")).toBe("/train");
    });
});
