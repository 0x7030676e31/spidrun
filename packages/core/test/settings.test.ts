import { describe, expect, test } from "vitest";

import type { RunRecord } from "../src/run/types";
import {
    allTimeBest,
    challengeConfig,
    dayKeyAt,
    IDLE_TIMEOUT_MAX_MS,
    IDLE_TIMEOUT_MIN_MS,
    normalizeIdleTimeoutMs,
    type PracticeSetup,
    practiceRunConfig,
    practiceSetupError,
    RANKED_LIVES,
    RANKED_LOCKOUT_MS,
    RANKED_MAX_DURATION_MS,
    rankedRunConfig,
    rebaseReferenceBest,
    referenceBest,
    requestRolloverChange,
    rolloverHourOn,
    sequenceConfig,
    totalDigits,
} from "../src/settings/settings";

function ranked(localDay: string, digits: number): RunRecord {
    return {
        mode: "ranked",
        inputStyle: "classic",
        startDigit: 1,
        endPos: digits,
        digits,
        livesLeft: 1,
        durationMs: 1000,
        splits: [],
        mistakes: [],
        chunkTarget: null,
        threshold: 1,
        challengePassed: null,
        localDay,
        createdAt: 0,
    };
}

describe("day rollover", () => {
    test("defaults to midnight", () => {
        expect(rolloverHourOn([], "2026-12-11")).toBe(0);
    });

    test("a change applies from the next day", () => {
        const result = requestRolloverChange([], 2, "2026-12-11");

        expect(result).toEqual({ ok: true, history: [{ hour: 2, effectiveFrom: "2026-12-12" }] });

        if (result.ok) {
            expect(rolloverHourOn(result.history, "2026-12-11")).toBe(0);
            expect(rolloverHourOn(result.history, "2026-12-12")).toBe(2);
        }
    });

    test("hours outside 0..4 or fractional hours are refused", () => {
        expect(requestRolloverChange([], 5, "2026-12-11")).toEqual({ ok: false, reason: "outOfRange" });
        expect(requestRolloverChange([], -1, "2026-12-11")).toEqual({ ok: false, reason: "outOfRange" });
        expect(requestRolloverChange([], 1.5, "2026-12-11")).toEqual({ ok: false, reason: "outOfRange" });
    });

    test("only one change every 30 days", () => {
        const history = [{ hour: 2, effectiveFrom: "2026-12-12" }];

        expect(requestRolloverChange(history, 3, "2027-01-09")).toEqual({
            ok: false,
            reason: "cooldown",
            availableOn: "2027-01-10",
        });
        expect(requestRolloverChange(history, 3, "2027-01-10").ok).toBe(true);
    });

    test("requesting the hour already in force changes nothing", () => {
        expect(requestRolloverChange([], 0, "2026-12-11")).toEqual({ ok: false, reason: "unchanged" });
    });

    test("dayKeyAt uses the hour in force on that calendar day", () => {
        const history = [{ hour: 2, effectiveFrom: "2026-12-12" }];

        expect(dayKeyAt(new Date(2026, 11, 11, 1, 0), history)).toBe("2026-12-11");
        expect(dayKeyAt(new Date(2026, 11, 13, 1, 0), history)).toBe("2026-12-12");
        expect(dayKeyAt(new Date(2026, 11, 13, 2, 0), history)).toBe("2026-12-13");
    });
});

describe("run configs", () => {
    test("ranked runs always use the fixed rules", () => {
        const config = rankedRunConfig({ inputStyle: "runway", idleTimeoutMs: 120_000 });

        expect(config).toEqual({
            mode: "ranked",
            inputStyle: "runway",
            startDigit: 1,
            endDigit: null,
            lives: RANKED_LIVES,
            lockoutMs: RANKED_LOCKOUT_MS,
            idleTimeoutMs: 120_000,
            maxDurationMs: RANKED_MAX_DURATION_MS,
            chunkTarget: null,
        });
        expect([RANKED_LIVES, RANKED_LOCKOUT_MS, RANKED_MAX_DURATION_MS]).toEqual([3, 800, 21_600_000]);
    });

    test("the idle timeout is clamped to 1–15 minutes in whole minutes", () => {
        expect(normalizeIdleTimeoutMs(10_000)).toBe(IDLE_TIMEOUT_MIN_MS);
        expect(normalizeIdleTimeoutMs(3_600_000)).toBe(IDLE_TIMEOUT_MAX_MS);
        expect(normalizeIdleTimeoutMs(150_000)).toBe(180_000);
        expect(normalizeIdleTimeoutMs(Number.NaN)).toBe(300_000);
        expect(rankedRunConfig({ inputStyle: "classic", idleTimeoutMs: 1 }).idleTimeoutMs).toBe(60_000);
    });

    test("practice has no lives, no lockout and no timeouts", () => {
        expect(
            practiceRunConfig({
                mode: "learn",
                inputStyle: "classic",
                startDigit: 3201,
                endDigit: 3300,
                chunkTarget: 33,
            }),
        ).toEqual({
            mode: "learn",
            inputStyle: "classic",
            startDigit: 3201,
            endDigit: 3300,
            lives: null,
            lockoutMs: 0,
            idleTimeoutMs: null,
            maxDurationMs: null,
            chunkTarget: 33,
        });
    });

    test("complete-the-sequence has 3 lives and the lockout; the challenge has the lockout but no lives", () => {
        expect(sequenceConfig([], "classic")).toEqual({
            prompts: [],
            lives: 3,
            inputStyle: "classic",
            lockoutMs: 800,
        });
        expect(challengeConfig([], "runway")).toEqual({
            prompts: [],
            lives: null,
            inputStyle: "runway",
            lockoutMs: 800,
        });
    });
});

describe("reference best", () => {
    test("allTimeBest only counts ranked runs", () => {
        expect(
            allTimeBest([ranked("2026-12-01", 3200), { ...ranked("2026-12-02", 5000), mode: "practice" }]),
        ).toBe(3200);
        expect(allTimeBest([])).toBe(0);
    });

    test("without a rebase the reference is the all-time best", () => {
        expect(referenceBest([ranked("2026-01-01", 3200)], null)).toBe(3200);
    });

    test("rebase lowers the reference to the best ranked run of the last 30 days", () => {
        const runs = [ranked("2026-01-01", 3200), ranked("2026-11-20", 600), ranked("2026-12-10", 900)];
        const result = rebaseReferenceBest(runs, null, "2026-12-11");

        expect(result).toEqual({ ok: true, setting: { value: 900, rebasedOn: "2026-12-11" } });

        if (result.ok) {
            expect(referenceBest(runs, result.setting)).toBe(900);
        }
    });

    test("after a rebase, new ranked results raise the reference again", () => {
        const runs = [ranked("2026-01-01", 3200), ranked("2026-12-20", 1400)];

        expect(referenceBest(runs, { value: 900, rebasedOn: "2026-12-11" })).toBe(1400);
    });

    test("rebase is refused without recent ranked runs, when it would not lower the reference, or within 30 days", () => {
        expect(rebaseReferenceBest([ranked("2026-01-01", 3200)], null, "2026-12-11")).toEqual({
            ok: false,
            reason: "noRecentRuns",
        });
        expect(rebaseReferenceBest([ranked("2026-12-10", 3200)], null, "2026-12-11")).toEqual({
            ok: false,
            reason: "notLower",
        });
        expect(
            rebaseReferenceBest(
                [ranked("2026-12-20", 500)],
                { value: 900, rebasedOn: "2026-12-11" },
                "2027-01-09",
            ),
        ).toEqual({ ok: false, reason: "cooldown", availableOn: "2027-01-10" });
    });

    test("the 30-day window includes today and the 29 days before it", () => {
        const runs = [ranked("2026-01-01", 3200), ranked("2026-11-11", 700), ranked("2026-11-12", 800)];

        expect(rebaseReferenceBest(runs, null, "2026-12-11")).toEqual({
            ok: true,
            setting: { value: 800, rebasedOn: "2026-12-11" },
        });
    });
});

describe("practiceSetupError", () => {
    const valid: PracticeSetup = { startDigit: 1, endDigit: null, hintDelaySec: null };
    const check = (o: Partial<PracticeSetup>) => practiceSetupError({ ...valid, ...o }, 1000);

    test("accepts a valid setup", () => {
        expect(check({})).toBeNull();
        expect(check({ startDigit: 1000, endDigit: 1000, hintDelaySec: 30 })).toBeNull();
        expect(check({ startDigit: 5, endDigit: 10, hintDelaySec: 1 })).toBeNull();
    });

    test("rejects a start outside the digits or not an integer", () => {
        expect(check({ startDigit: 0 })).toBe("badStart");
        expect(check({ startDigit: 1001 })).toBe("badStart");
        expect(check({ startDigit: 1.5 })).toBe("badStart");
        expect(check({ startDigit: Number.NaN })).toBe("badStart");
    });

    test("rejects an end before the start, beyond the digits or not an integer", () => {
        expect(check({ startDigit: 10, endDigit: 9 })).toBe("badEnd");
        expect(check({ endDigit: 1001 })).toBe("badEnd");
        expect(check({ endDigit: 2.5 })).toBe("badEnd");
    });

    test("rejects a hint delay outside 1..30 or not an integer", () => {
        expect(check({ hintDelaySec: 0 })).toBe("badHintDelay");
        expect(check({ hintDelaySec: 31 })).toBe("badHintDelay");
        expect(check({ hintDelaySec: 1.5 })).toBe("badHintDelay");
    });
});

describe("totalDigits", () => {
    test("leaves out lessons", () => {
        expect(
            totalDigits([ranked("2026-12-10", 40), { ...ranked("2026-12-10", 300), mode: "lesson" }]),
        ).toBe(40);
    });

    test("is 0 without runs", () => {
        expect(totalDigits([])).toBe(0);
    });

    test("sums the correct digits of every run in every mode", () => {
        const runs: RunRecord[] = [
            ranked("2026-12-01", 120),
            { ...ranked("2026-12-02", 0), mode: "practice" },
            { ...ranked("2026-12-03", 35), mode: "sequence" },
        ];

        expect(totalDigits(runs)).toBe(155);
    });
});
