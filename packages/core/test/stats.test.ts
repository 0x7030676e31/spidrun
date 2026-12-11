import { describe, expect, test } from "vitest";

import { createRun, step } from "../src/run/engine";
import { compareSplits, recordStats, runStats, toRunRecord, updateBestSegments } from "../src/run/stats";
import type { RunRecord, RunState } from "../src/run/types";
import { pi, practiceConfig, rankedConfig } from "./helpers";

function stateWith(overrides: Partial<RunState>): RunState {
    return { ...createRun(rankedConfig()), ...overrides };
}

describe("runStats", () => {
    test("dps and accuracy", () => {
        const stats = runStats(
            stateWith({ correctCount: 10, wrongCount: 2, startedAt: 0, endedAt: 5000 }),
            9999,
        );

        expect(stats).toEqual({ digits: 10, durationMs: 5000, dps: 2, accuracy: 10 / 12 });
    });

    test("a running state measures duration up to now", () => {
        expect(runStats(stateWith({ correctCount: 4, startedAt: 1000 }), 3000).durationMs).toBe(2000);
    });

    test("no attempts yields dps 0 and accuracy 1", () => {
        expect(runStats(createRun(rankedConfig()), 5000)).toEqual({
            digits: 0,
            durationMs: 0,
            dps: 0,
            accuracy: 1,
        });
    });
});

describe("splits", () => {
    test("compareSplits vs PB and gold segments", () => {
        const rows = compareSplits([60000, 125000], [62000, 120000], [61000, 60000]);

        expect(rows[0]).toEqual({
            index: 0,
            elapsedMs: 60000,
            segmentMs: 60000,
            deltaVsPbMs: -2000,
            gold: true,
        });
        expect(rows[1]).toEqual({
            index: 1,
            elapsedMs: 125000,
            segmentMs: 65000,
            deltaVsPbMs: 5000,
            gold: false,
        });
    });

    test("compareSplits with no PB: delta null, every segment gold when bestSegments is empty", () => {
        const rows = compareSplits([60000, 125000], null, []);

        expect(rows.map((r) => [r.deltaVsPbMs, r.gold])).toEqual([
            [null, true],
            [null, true],
        ]);
    });

    test("compareSplits: a split beyond the PB's length has a null delta", () => {
        expect(compareSplits([60000, 125000], [62000], [61000])[1]?.deltaVsPbMs).toBeNull();
    });

    test("updateBestSegments keeps the per-index minimum and extends the array", () => {
        expect(updateBestSegments([61000], [60000, 125000])).toEqual([60000, 65000]);
        expect(updateBestSegments([50000, 70000], [60000, 125000])).toEqual([50000, 65000]);
    });
});

describe("records", () => {
    test("toRunRecord copies the state; endPos = cursor − 1; createdAt = startedAt; splits rounded to 10 ms", () => {
        let s = createRun(rankedConfig());

        for (const [i, ch] of [...pi.slice(1, 100)].entries()) {
            s = step(pi, s, { type: "digit", digit: Number(ch), t: 1_700_000_000_000 + i * 101 + 3 });
        }

        s = step(pi, s, { type: "digit", digit: 0, t: 1_700_000_020_000 });
        s = step(pi, s, { type: "quit", t: 1_700_000_030_000 });

        const record = toRunRecord(s, { localDay: "2026-12-11", threshold: 1600 });

        expect(record).toEqual({
            mode: "ranked",
            inputStyle: "classic",
            startDigit: 1,
            endPos: 100,
            digits: 100,
            livesLeft: 2,
            durationMs: 30_000 - 3,
            splits: [10000],
            mistakes: [101],
            chunkTarget: null,
            threshold: 1600,
            challengePassed: null,
            localDay: "2026-12-11",
            createdAt: 1_700_000_000_003,
        } satisfies RunRecord);
    });

    test("toRunRecord of an empty practice run has endPos = startDigit − 1", () => {
        const record = toRunRecord(
            { ...createRun(practiceConfig({ startDigit: 50 })), startedAt: 5 },
            {
                localDay: "2026-12-11",
                threshold: null,
            },
        );

        expect(record.endPos).toBe(49);
        expect(record.digits).toBe(0);
    });

    test("recordStats derives dps and accuracy from a record", () => {
        const record = { digits: 30, durationMs: 10_000, mistakes: [4, 9] } as RunRecord;

        expect(recordStats(record)).toEqual({ dps: 3, accuracy: 30 / 32 });
    });
});
