import { describe, expect, test } from "vitest";

import { challengePath, readChallenge, whoOf } from "../src";

describe("a challenge in a link", () => {
    test("carries the digits, the mode and a name, and comes back the same", () => {
        for (const challenge of [
            { digits: 412, mode: "ranked", by: "" },
            { digits: 1, mode: "mercy", by: "" },
            { digits: 100_000, mode: "mercy", by: "Zoë & Żaneta" },
        ] as const) {
            expect(readChallenge(challengePath(challenge))).toEqual(challenge);
        }
    });

    test("looks like something to type", () => {
        expect(challengePath({ digits: 412, mode: "ranked", by: "" })).toBe("/beat/412");
        expect(challengePath({ digits: 120, mode: "mercy", by: "Maya" })).toBe("/beat/120/no-mercy?by=Maya");
    });

    test("may end with a slash and have more behind it", () => {
        expect(readChallenge("/beat/412/")).toEqual({ digits: 412, mode: "ranked", by: "" });
        expect(readChallenge("/beat/412/no-mercy/?utm=x&by=Maya#top")).toEqual({
            digits: 412,
            mode: "mercy",
            by: "Maya",
        });
    });

    test("is nothing when the number can't be or the link is broken", () => {
        for (const path of [
            "/",
            "/beat",
            "/beat/",
            "/beat/0",
            "/beat/100001",
            "/beat/-5",
            "/beat/4.5",
            "/beat/abc",
            "/beat/412/hard",
            "/pi-digits",
        ]) {
            expect(readChallenge(path), path).toBeNull();
        }
    });

    test("has a name that is short, plain text, whatever someone wrote", () => {
        const by = (name: string) => readChallenge(`/beat/9?by=${name}`)?.by;

        expect(by("%20%20@Maya%20")).toBe("Maya");
        expect(by(encodeURIComponent("<b>Hi</b>\n\u202e"))).toBe("bHi/b");
        expect(by("x".repeat(50))).toHaveLength(20);
        expect(by(encodeURIComponent("👩‍🚀".repeat(30)))).not.toMatch(/\ufffd/);
        expect(by("%E0%A4%A")).toBeDefined();
    });

    test("is from a friend without a name", () => {
        expect(whoOf({ digits: 9, mode: "ranked", by: "" })).toBe("A friend");
        expect(whoOf({ digits: 9, mode: "ranked", by: "Maya" })).toBe("@Maya");
    });
});
