import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, fireEvent, screen } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../src/App";
import { transitionKind } from "../src/lib/transitions";
import { renderWithAppState } from "./support/testAppState";

type UpdateCallback = () => Promise<void> | void;

const pending: UpdateCallback[] = [];
const startViewTransition = vi.fn((update: UpdateCallback) => {
    pending.push(update);

    return { finished: Promise.resolve(), ready: Promise.resolve(), updateCallbackDone: Promise.resolve() };
});

function reducedMotion(matches: boolean): void {
    vi.stubGlobal(
        "matchMedia",
        vi.fn((query: string) => ({ matches: matches && query.includes("reduce"), media: query })),
    );
}

async function flush(): Promise<void> {
    while (pending.length > 0) {
        await pending.shift()?.();
    }
}

function renderAt(path: string) {
    const history = createMemoryHistory();
    history.set({ value: path, replace: true });
    renderWithAppState(() => (
        <App router={(props) => <MemoryRouter history={history}>{props.children}</MemoryRouter>} />
    ));

    return history;
}

beforeEach(() => {
    pending.length = 0;
    startViewTransition.mockClear();
    reducedMotion(false);
    Object.assign(document, { startViewTransition });
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, "startViewTransition");
    delete document.documentElement.dataset.nav;
});

describe("transitionKind", () => {
    it("fades between pages at the same depth and slides between depths", () => {
        expect(transitionKind("/", "/train")).toBe("fade");
        expect(transitionKind("/profile", "/settings")).toBe("forward");
        expect(transitionKind("/chunks/3", "/chunks")).toBe("back");
        expect(transitionKind("/nope", "/")).toBe("fade");
        expect(transitionKind("/train", "/practice?x=1")).toBe("forward");
    });
});

describe("navigation transitions", () => {
    it("animates a tab switch and lands on the tab", async () => {
        const history = renderAt("/");

        fireEvent.click(screen.getByRole("link", { name: "Train" }));
        await flush();

        expect(startViewTransition).toHaveBeenCalledTimes(1);
        expect(document.documentElement.dataset.nav).toBe("fade");
        expect(history.get()).toBe("/train");
    });

    it("navigates instantly under reduced motion", async () => {
        reducedMotion(true);
        const history = renderAt("/");

        fireEvent.click(screen.getByRole("link", { name: "Train" }));

        await vi.waitFor(() => expect(history.get()).toBe("/train"));
        expect(startViewTransition).not.toHaveBeenCalled();
    });

    it("navigates instantly without the View Transitions API", async () => {
        Reflect.deleteProperty(document, "startViewTransition");
        const history = renderAt("/");

        fireEvent.click(screen.getByRole("link", { name: "Train" }));

        await vi.waitFor(() => expect(history.get()).toBe("/train"));
    });

    it("ends on the second of two quick navigations", async () => {
        const history = renderAt("/");

        fireEvent.click(screen.getByRole("link", { name: "Train" }));
        fireEvent.click(screen.getByRole("link", { name: "Learn" }));
        await flush();

        expect(history.get()).toBe("/chunks");
    });

    it("finishes the update while the browser holds animation frames back", async () => {
        vi.stubGlobal(
            "requestAnimationFrame",
            vi.fn(() => 0),
        );
        const history = renderAt("/");

        fireEvent.click(screen.getByRole("link", { name: "Train" }));
        await flush();

        expect(history.get()).toBe("/train");
    }, 2000);
});
