import type { InputStyle, RunConfig, RunMode, RunRecord } from "../run/types";
import type { Prompt, SequenceConfig } from "../sequence/session";
import { addDays, type DayKey, localDayKey } from "../util/day";
import { HINT_DELAY_MAX_SEC } from "./profile";

// Fixed rules: deliberately not settings.
export const RANKED_LIVES = 3;
export const RANKED_LOCKOUT_MS = 800;
export const RANKED_MAX_DURATION_MS = 6 * 60 * 60 * 1000;
export const SEQUENCE_LIVES = 3;

export const IDLE_TIMEOUT_MIN_MS = 60_000;
export const IDLE_TIMEOUT_MAX_MS = 15 * 60_000;
export const IDLE_TIMEOUT_DEFAULT_MS = 5 * 60_000;
export const ROLLOVER_MAX_HOUR = 4;
export const SETTING_COOLDOWN_DAYS = 30;
export const REBASE_WINDOW_DAYS = 30;

export interface RolloverChange {
    hour: number;
    effectiveFrom: DayKey;
}

export interface ReferenceBestSetting {
    value: number;
    rebasedOn: DayKey;
}

export type CooldownRefusal = { ok: false; reason: "cooldown"; availableOn: DayKey };

export type RolloverResult =
    | { ok: true; history: RolloverChange[] }
    | { ok: false; reason: "outOfRange" | "unchanged" }
    | CooldownRefusal;

export type RebaseResult =
    | { ok: true; setting: ReferenceBestSetting }
    | { ok: false; reason: "noRecentRuns" | "notLower" }
    | CooldownRefusal;

export function rolloverHourOn(history: RolloverChange[], day: DayKey): number {
    let hour = 0;

    for (const change of history) {
        if (change.effectiveFrom <= day) {
            hour = change.hour;
        }
    }

    return hour;
}

export function dayKeyAt(d: Date, history: RolloverChange[]): DayKey {
    const calendarDay = localDayKey(d);

    return d.getHours() < rolloverHourOn(history, calendarDay) ? addDays(calendarDay, -1) : calendarDay;
}

/** History must stay sorted by effectiveFrom; a change requested today applies from tomorrow. */
export function requestRolloverChange(
    history: RolloverChange[],
    hour: number,
    today: DayKey,
): RolloverResult {
    if (!Number.isInteger(hour) || hour < 0 || hour > ROLLOVER_MAX_HOUR) {
        return { ok: false, reason: "outOfRange" };
    }

    const effectiveFrom = addDays(today, 1);

    if (rolloverHourOn(history, effectiveFrom) === hour) {
        return { ok: false, reason: "unchanged" };
    }

    const last = history.at(-1);

    if (last !== undefined) {
        const availableOn = addDays(last.effectiveFrom, SETTING_COOLDOWN_DAYS - 1);

        if (today < availableOn) {
            return { ok: false, reason: "cooldown", availableOn };
        }
    }

    return { ok: true, history: [...history, { hour, effectiveFrom }] };
}

/** Whole minutes between 1 and 15. */
export function normalizeIdleTimeoutMs(ms: number): number {
    if (!Number.isFinite(ms)) {
        return IDLE_TIMEOUT_DEFAULT_MS;
    }

    const minutes = Math.round(ms / 60_000) * 60_000;

    return Math.min(IDLE_TIMEOUT_MAX_MS, Math.max(IDLE_TIMEOUT_MIN_MS, minutes));
}

export function rankedRunConfig(o: { inputStyle: InputStyle; idleTimeoutMs: number }): RunConfig {
    return {
        mode: "ranked",
        inputStyle: o.inputStyle,
        startDigit: 1,
        endDigit: null,
        lives: RANKED_LIVES,
        lockoutMs: RANKED_LOCKOUT_MS,
        idleTimeoutMs: normalizeIdleTimeoutMs(o.idleTimeoutMs),
        maxDurationMs: RANKED_MAX_DURATION_MS,
        chunkTarget: null,
    };
}

export function noMercyRunConfig(o: { inputStyle: InputStyle }): RunConfig {
    return {
        mode: "noMercy",
        inputStyle: o.inputStyle,
        startDigit: 1,
        endDigit: null,
        lives: 1,
        lockoutMs: 0,
        idleTimeoutMs: null,
        maxDurationMs: RANKED_MAX_DURATION_MS,
        chunkTarget: null,
        meter: true,
    };
}

export function practiceRunConfig(o: {
    mode: Exclude<RunMode, "ranked" | "sequence" | "challenge" | "legendary">;
    inputStyle: InputStyle;
    startDigit: number;
    endDigit: number | null;
    chunkTarget: number | null;
}): RunConfig {
    return { ...o, lives: null, lockoutMs: 0, idleTimeoutMs: null, maxDurationMs: null };
}

export type PracticeSetupError = "badStart" | "badEnd" | "badHintDelay";

export interface PracticeSetup {
    startDigit: number;
    endDigit: number | null;
    hintDelaySec: number | null;
}

/** Null when the setup can start a practice run; the checks run in the order of the union. */
export function practiceSetupError(setup: PracticeSetup, piLength: number): PracticeSetupError | null {
    const { startDigit, endDigit, hintDelaySec } = setup;

    if (!Number.isInteger(startDigit) || startDigit < 1 || startDigit > piLength) {
        return "badStart";
    }

    if (endDigit !== null && (!Number.isInteger(endDigit) || endDigit < startDigit || endDigit > piLength)) {
        return "badEnd";
    }

    if (
        hintDelaySec !== null &&
        (!Number.isInteger(hintDelaySec) || hintDelaySec < 1 || hintDelaySec > HINT_DELAY_MAX_SEC)
    ) {
        return "badHintDelay";
    }

    return null;
}

export function sequenceConfig(prompts: Prompt[], inputStyle: InputStyle): SequenceConfig {
    return { prompts, lives: SEQUENCE_LIVES, inputStyle, lockoutMs: RANKED_LOCKOUT_MS };
}

export function challengeConfig(prompts: Prompt[], inputStyle: InputStyle): SequenceConfig {
    return { prompts, lives: null, inputStyle, lockoutMs: RANKED_LOCKOUT_MS };
}

function bestRanked(runs: RunRecord[], from: DayKey | null = null): number {
    let best = 0;

    for (const run of runs) {
        if (run.mode === "ranked" && (from === null || run.localDay >= from)) {
            best = Math.max(best, run.digits);
        }
    }

    return best;
}

export function allTimeBest(runs: RunRecord[]): number {
    return bestRanked(runs);
}

/** Correct digits typed across every run in every mode but lessons, which repeat their pieces. */
export function totalDigits(runs: readonly RunRecord[]): number {
    return runs.reduce((sum, run) => sum + (run.mode === "lesson" ? 0 : run.digits), 0);
}

/** The best the 50% rule uses: the all-time best, or after a rebase the rebased value raised by any later result. */
export function referenceBest(runs: RunRecord[], setting: ReferenceBestSetting | null): number {
    if (setting === null) {
        return allTimeBest(runs);
    }

    return Math.max(setting.value, bestRanked(runs, setting.rebasedOn));
}

export function rebaseReferenceBest(
    runs: RunRecord[],
    setting: ReferenceBestSetting | null,
    today: DayKey,
): RebaseResult {
    if (setting !== null) {
        const availableOn = addDays(setting.rebasedOn, SETTING_COOLDOWN_DAYS);

        if (today < availableOn) {
            return { ok: false, reason: "cooldown", availableOn };
        }
    }

    const recent = bestRanked(runs, addDays(today, -(REBASE_WINDOW_DAYS - 1)));

    if (recent === 0) {
        return { ok: false, reason: "noRecentRuns" };
    }

    if (recent >= referenceBest(runs, setting)) {
        return { ok: false, reason: "notLower" };
    }

    return { ok: true, setting: { value: recent, rebasedOn: today } };
}
