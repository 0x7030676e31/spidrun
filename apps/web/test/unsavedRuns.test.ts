import { encodeRun, type RunRecord } from "@spidrun/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { flushUnsavedRuns, stashUnsavedRun, UNSAVED_RUNS_KEY, unsavedRuns } from "../src/lib/unsavedRuns";

function run(createdAt: number): RunRecord {
    return {
        mode: "ranked",
        inputStyle: "classic",
        startDigit: 1,
        endPos: 30,
        digits: 30,
        livesLeft: 1,
        durationMs: 20_000,
        splits: [],
        mistakes: [],
        chunkTarget: null,
        threshold: 10,
        challengePassed: null,
        localDay: "2026-12-11",
        createdAt,
    };
}

afterEach(() => {
    localStorage.clear();
});

describe("unsaved runs", () => {
    it("stashes each run once, encoded", () => {
        stashUnsavedRun(run(1));
        stashUnsavedRun(run(2));
        stashUnsavedRun(run(1));

        expect(unsavedRuns()).toEqual([encodeRun(run(1)), encodeRun(run(2))]);
    });

    it("flushes the stash and clears it once the append resolves", async () => {
        stashUnsavedRun(run(1));
        const append = vi.fn(async (_encoded: string[]) => {});

        await flushUnsavedRuns(append);

        expect(append).toHaveBeenCalledWith([encodeRun(run(1))]);
        expect(localStorage.getItem(UNSAVED_RUNS_KEY)).toBeNull();
    });

    it("keeps the stash when the append rejects", async () => {
        stashUnsavedRun(run(1));

        await expect(flushUnsavedRuns(() => Promise.reject(new Error("offline")))).rejects.toThrow("offline");

        expect(unsavedRuns()).toEqual([encodeRun(run(1))]);
    });

    it("keeps runs stashed while a flush is in flight", async () => {
        stashUnsavedRun(run(1));

        await flushUnsavedRuns(async () => {
            stashUnsavedRun(run(2));
        });

        expect(unsavedRuns()).toEqual([encodeRun(run(2))]);
    });

    it("does not call append when nothing is stashed", async () => {
        const append = vi.fn(async (_encoded: string[]) => {});

        await flushUnsavedRuns(append);

        expect(append).not.toHaveBeenCalled();
    });
});
