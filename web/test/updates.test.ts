import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

import { isOlder, readRelease, updateFor } from "../src/lib/updates";

describe("versions", () => {
    test("are compared number by number", () => {
        expect(isOlder("0.9.0", "0.10.0")).toBe(true);
        expect(isOlder("0.13.1", "0.13.2")).toBe(true);
        expect(isOlder("0.13.0", "0.13.0")).toBe(false);
        expect(isOlder("1.0.0", "0.13.0")).toBe(false);
    });

    test("that can't be read are never older", () => {
        expect(isOlder("0.13", "0.14.0")).toBe(false);
        expect(isOlder("0.13.0", "soon")).toBe(false);
    });

    test("this one isn't older than the oldest that works", () => {
        const { version, minimumVersion } = JSON.parse(
            readFileSync(join(__dirname, "../../package.json"), "utf8"),
        );

        expect(minimumVersion).toMatch(/^\d+\.\d+\.\d+$/);
        expect(isOlder(version, minimumVersion)).toBe(false);
    });
});

describe("what the site says", () => {
    test("is read as an object or as text", () => {
        const said = { version: "0.14.0", minimum: "0.13.0" };

        expect(readRelease(said)).toEqual(said);
        expect(readRelease(JSON.stringify(said))).toEqual(said);
    });

    test("counts for nothing when it isn't a release", () => {
        for (const said of ["<!doctype html>", "", null, 5, {}, { version: "0.14.0" }, { minimum: 1 }]) {
            expect(readRelease(said)).toBeNull();
        }
    });
});

describe("an update", () => {
    const site = { version: "0.15.0", minimum: "0.14.0" };

    test("is required below the oldest version that works", () => {
        expect(updateFor(site, "0.13.9", true)).toEqual({ version: "0.15.0", isRequired: true });
        expect(updateFor(site, "0.13.9", false)).toEqual({ version: "0.15.0", isRequired: true });
    });

    test("is offered to the Android app only, as the website is always the newest", () => {
        expect(updateFor(site, "0.14.0", true)).toEqual({ version: "0.15.0", isRequired: false });
        expect(updateFor(site, "0.14.0", false)).toBeNull();
    });

    test("isn't there for the newest, or for one the site doesn't have yet", () => {
        expect(updateFor(site, "0.15.0", true)).toBeNull();
        expect(updateFor(site, "0.16.0", true)).toBeNull();
    });
});
