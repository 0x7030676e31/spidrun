import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";

import InstallBanner from "../src/components/InstallBanner/InstallBanner";
import { APK_URL } from "../src/lib/download";
import { isAndroidBrowser } from "../src/lib/platform";

afterEach(() => {
    cleanup();
    localStorage.clear();
});

const PIXEL =
    "Mozilla/5.0 (Linux; Android 15; moto g86) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const IPHONE =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const DESKTOP =
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

describe("isAndroidBrowser", () => {
    it("is true only for Android user agents", () => {
        expect(isAndroidBrowser(PIXEL)).toBe(true);
        expect(isAndroidBrowser(IPHONE)).toBe(false);
        expect(isAndroidBrowser(DESKTOP)).toBe(false);
    });
});

describe("InstallBanner", () => {
    it("offers the APK", () => {
        render(() => <InstallBanner />);

        expect(screen.getByText("Get spidrun for Android")).toBeTruthy();
        expect(screen.getByRole("link", { name: "Download" }).getAttribute("href")).toBe(APK_URL);
    });

    it("stays away once dismissed", () => {
        render(() => <InstallBanner />);
        fireEvent.click(screen.getByRole("button", { name: "Not now" }));

        expect(screen.queryByText("Get spidrun for Android")).toBeNull();

        cleanup();
        render(() => <InstallBanner />);

        expect(screen.queryByText("Get spidrun for Android")).toBeNull();
    });
});
