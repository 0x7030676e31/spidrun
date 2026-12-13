import { describe, expect, it } from "vitest";

import { backAction } from "../src/lib/backButton";

describe("backAction", () => {
    it("stops when the screen handled it, like a dialog closing or a run asking", () => {
        expect(backAction({ handled: true, path: "/ranked", canGoBack: true })).toBe("none");
    });

    it("goes back a page when there is one", () => {
        expect(backAction({ handled: false, path: "/chunks/3", canGoBack: true })).toBe("back");
    });

    it("leaves the app from Today, or when there is nowhere to go back to", () => {
        expect(backAction({ handled: false, path: "/", canGoBack: true })).toBe("exit");
        expect(backAction({ handled: false, path: "/train", canGoBack: false })).toBe("exit");
    });
});
