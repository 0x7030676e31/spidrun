import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";

import { App } from "../src/App";
import { renderWithAppState } from "./support/testAppState";

function renderAt(path: string) {
    const history = createMemoryHistory();
    history.set({ value: path, replace: true });

    return renderWithAppState(() => (
        <App router={(props) => <MemoryRouter history={history}>{props.children}</MemoryRouter>} />
    ));
}

describe("App routes", () => {
    it("renders the Reference screen at /reference", async () => {
        renderAt("/reference");

        expect(await screen.findByRole("heading", { name: "Reference" })).toBeTruthy();
    });

    it("renders Home for an unknown route", async () => {
        renderAt("/nowhere");

        expect(await screen.findByRole("link", { name: "Ranked" })).toBeTruthy();
    });
});
