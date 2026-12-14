import { beforeEach, describe, expect, it, vi } from "vitest";

import { afterWelcome } from "../src/lib/welcome";

function page(welcomed: boolean): void {
    document.body.innerHTML =
        '<div id="welcome"><button data-welcome-start>Start learning</button></div><div id="root"></div>';

    if (welcomed) {
        document.documentElement.dataset.welcome = "";
    } else {
        delete document.documentElement.dataset.welcome;
    }
}

describe("the app behind the welcome", () => {
    beforeEach(() => {
        localStorage.clear();
        history.replaceState(null, "", "/");
    });

    it("starts at once for a returning player and drops the welcome", () => {
        page(false);
        const start = vi.fn();

        afterWelcome(start);

        expect(start).toHaveBeenCalledOnce();
        expect(location.pathname).toBe("/");
        expect(document.getElementById("welcome")).toBeNull();
        expect(localStorage.getItem("spidrun:visited")).not.toBeNull();
    });

    it("waits for Start learning on a first visit", () => {
        page(true);
        const start = vi.fn();

        afterWelcome(start);
        expect(start).not.toHaveBeenCalled();
        expect(document.getElementById("welcome")).not.toBeNull();

        document.querySelector<HTMLButtonElement>("[data-welcome-start]")?.click();

        expect(start).toHaveBeenCalledOnce();
        expect(location.pathname).toBe("/");
        expect(document.getElementById("welcome")).toBeNull();
        expect(document.documentElement.dataset.welcome).toBeUndefined();
        expect(localStorage.getItem("spidrun:visited")).not.toBeNull();
    });

    it("drops the request for the welcome from the address once the app starts", () => {
        page(true);
        history.replaceState(null, "", "/?welcome");

        afterWelcome(vi.fn());
        document.querySelector<HTMLButtonElement>("[data-welcome-start]")?.click();

        expect(location.pathname + location.search).toBe("/");
    });
});
