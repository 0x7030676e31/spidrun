import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";

import UpdateBanner from "../src/components/UpdateBanner/UpdateBanner";
import { APK_URL } from "../src/lib/download";
import { isNewer } from "../src/lib/updates";

afterEach(() => {
    cleanup();
    localStorage.clear();
});

describe("isNewer", () => {
    it("compares versions part by part, as numbers", () => {
        expect(isNewer("0.3.1", "0.3.0")).toBe(true);
        expect(isNewer("0.10.0", "0.9.9")).toBe(true);
        expect(isNewer("1.0.0", "0.99.0")).toBe(true);
        expect(isNewer("0.3.0", "0.3.0")).toBe(false);
        expect(isNewer("0.2.9", "0.3.0")).toBe(false);
    });

    it("ignores a version it can't read", () => {
        expect(isNewer("soon", "0.3.0")).toBe(false);
    });
});

describe("UpdateBanner", () => {
    it("offers the download when the site has a newer version", async () => {
        render(() => <UpdateBanner current="0.3.0" latest={async () => "0.3.1"} />);

        expect(await screen.findByText("spidrun 0.3.1 is out")).toBeTruthy();
        expect(screen.getByRole("link", { name: "Download" }).getAttribute("href")).toBe(APK_URL);
    });

    it("says nothing when the app is up to date or the check fails", async () => {
        render(() => <UpdateBanner current="0.3.0" latest={async () => "0.3.0"} />);
        render(() => <UpdateBanner current="0.3.0" latest={async () => null} />);
        await Promise.resolve();

        expect(screen.queryByText(/is out/)).toBeNull();
    });

    it("stays away for a version once dismissed", async () => {
        render(() => <UpdateBanner current="0.3.0" latest={async () => "0.3.1"} />);
        fireEvent.click(await screen.findByRole("button", { name: "Not now" }));

        expect(screen.queryByText(/is out/)).toBeNull();

        cleanup();
        render(() => <UpdateBanner current="0.3.0" latest={async () => "0.3.1"} />);
        await Promise.resolve();

        expect(screen.queryByText(/is out/)).toBeNull();
    });
});
