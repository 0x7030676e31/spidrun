import { defaultProfile, type RunRecord } from "@spidrun/core";
import { afterEach, describe, expect, it } from "vitest";

import { clearSnapshot, loadSnapshot, saveSnapshot } from "../src/lib/snapshot";

const run: RunRecord = {
    mode: "ranked",
    inputStyle: "classic",
    startDigit: 1,
    endPos: 42,
    digits: 42,
    livesLeft: 0,
    durationMs: 20_000,
    splits: [],
    mistakes: [43, 43, 43],
    chunkTarget: null,
    threshold: 10,
    challengePassed: null,
    localDay: "2026-12-13",
    createdAt: new Date(2026, 11, 13, 12).getTime(),
};

afterEach(() => localStorage.clear());

describe("the last-known data snapshot", () => {
    it("gives back the runs and profile saved for the same user", () => {
        const profile = { ...defaultProfile(), goal: 3102 };
        saveSnapshot("ada", [run], profile);

        const snapshot = loadSnapshot("ada");

        expect(snapshot?.runs).toEqual([run]);
        expect(snapshot?.profile.goal).toBe(3102);
    });

    it("gives nothing for another user, or with nothing saved", () => {
        expect(loadSnapshot("ada")).toBeNull();

        saveSnapshot("ada", [run], defaultProfile());

        expect(loadSnapshot("grace")).toBeNull();
    });

    it("names whose data it holds, so the app can show it before sign-in settles", () => {
        saveSnapshot("ada", [run], defaultProfile());

        expect(loadSnapshot()?.uid).toBe("ada");

        clearSnapshot();

        expect(loadSnapshot()).toBeNull();
    });

    it("ignores a damaged snapshot", () => {
        localStorage.setItem("spidrun:snapshot", "{not json");

        expect(loadSnapshot("ada")).toBeNull();
    });
});
