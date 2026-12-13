import type { InputStyle, RunMode, RunRecord } from "../run/types";
import { addDays } from "../util/day";

/**
 * Packed run records, version 1. Every integer is an unsigned LEB128 varint, and nullable fields
 * are stored as value + 1 (0 = null). Durations and splits are kept at 10 ms precision.
 */
export const CODEC_VERSION = 1;

// Stored by index: only ever append.
// Append only: a record stores its mode's index.
const MODES: RunMode[] = [
    "ranked",
    "sequence",
    "challenge",
    "practice",
    "learn",
    "review",
    "legendary",
    "lesson",
    "noMercy",
];
const INPUT_STYLES: InputStyle[] = ["classic", "runway"];
const EPOCH_DAY = "2020-01-01";
const EPOCH_DAY_MS = Date.UTC(2020, 0, 1);
const DAY_MS = 86_400_000;

class Writer {
    private bytes: number[] = [];

    uint(n: number): void {
        if (!Number.isInteger(n) || n < 0) {
            throw new RangeError(`cannot encode ${n} as an unsigned varint`);
        }

        let rest = n;

        while (rest >= 0x80) {
            this.bytes.push((rest % 0x80) | 0x80);
            rest = Math.floor(rest / 0x80);
        }

        this.bytes.push(rest);
    }

    /** Zigzag: 0, -1, 1, -2 … → 0, 1, 2, 3 … */
    int(n: number): void {
        this.uint(n < 0 ? -2 * n - 1 : 2 * n);
    }

    nullable(n: number | null): void {
        this.uint(n === null ? 0 : n + 1);
    }

    toBase64Url(): string {
        return btoa(String.fromCharCode(...this.bytes))
            .replace(/\+/g, "-")
            .replace(/\//g, "_")
            .replace(/=+$/, "");
    }
}

class Reader {
    private offset = 0;
    private readonly bytes: Uint8Array;

    constructor(encoded: string) {
        const binary = atob(encoded.replace(/-/g, "+").replace(/_/g, "/"));
        this.bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    }

    uint(): number {
        let result = 0;
        let scale = 1;

        while (true) {
            const byte = this.bytes[this.offset++];

            if (byte === undefined) {
                throw new Error("truncated run record");
            }

            result += (byte & 0x7f) * scale;

            if (byte < 0x80) {
                return result;
            }

            scale *= 0x80;
        }
    }

    int(): number {
        const z = this.uint();

        return z % 2 === 0 ? z / 2 : -(z + 1) / 2;
    }

    nullable(): number | null {
        const n = this.uint();

        return n === 0 ? null : n - 1;
    }
}

function dayIndex(localDay: string): number {
    const [y, m, d] = localDay.split("-").map(Number) as [number, number, number];

    return Math.round((Date.UTC(y, m - 1, d) - EPOCH_DAY_MS) / DAY_MS);
}

function deltas(values: number[]): number[] {
    return values.map((v, i) => v - (i === 0 ? 0 : (values[i - 1] ?? 0)));
}

function enumIndex<T>(values: T[], value: T): number {
    const index = values.indexOf(value);

    if (index < 0) {
        throw new RangeError(`unknown value ${String(value)}`);
    }

    return index;
}

function enumValue<T>(values: T[], index: number): T {
    const value = values[index];

    if (value === undefined) {
        throw new RangeError(`unknown enum index ${index}`);
    }

    return value;
}

export function encodeRun(r: RunRecord): string {
    const w = new Writer();

    w.uint(CODEC_VERSION);
    w.uint(enumIndex(MODES, r.mode));
    w.uint(enumIndex(INPUT_STYLES, r.inputStyle));
    w.nullable(r.livesLeft);
    w.uint(r.startDigit);
    w.int(r.endPos - r.startDigit + 1);
    w.uint(r.digits);
    w.uint(Math.round(r.durationMs / 10));
    w.uint(Math.floor(r.createdAt / 1000));
    w.uint(r.createdAt % 1000);
    w.uint(dayIndex(r.localDay));
    w.nullable(r.threshold);
    w.nullable(r.chunkTarget);
    w.uint(r.challengePassed === null ? 0 : r.challengePassed ? 2 : 1);

    w.uint(r.splits.length);

    for (const delta of deltas(r.splits.map((ms) => Math.round(ms / 10)))) {
        w.uint(delta);
    }

    const mistakes = [...r.mistakes].sort((a, b) => a - b);
    w.uint(mistakes.length);

    for (const delta of deltas(mistakes)) {
        w.uint(delta);
    }

    return w.toBase64Url();
}

export function decodeRun(s: string): RunRecord {
    const r = new Reader(s);
    const version = r.uint();

    if (version !== CODEC_VERSION) {
        throw new Error(`unsupported run record version ${version}`);
    }

    const mode = enumValue(MODES, r.uint());
    const inputStyle = enumValue(INPUT_STYLES, r.uint());
    const livesLeft = r.nullable();
    const startDigit = r.uint();
    const endPos = r.int() + startDigit - 1;
    const digits = r.uint();
    const durationMs = r.uint() * 10;
    const createdAt = r.uint() * 1000 + r.uint();
    const localDay = addDays(EPOCH_DAY, r.uint());
    const threshold = r.nullable();
    const chunkTarget = r.nullable();
    const challenge = r.uint();

    const splits: number[] = [];
    const splitCount = r.uint();

    for (let i = 0, total = 0; i < splitCount; i++) {
        total += r.uint();
        splits.push(total * 10);
    }

    const mistakes: number[] = [];
    const mistakeCount = r.uint();

    for (let i = 0, pos = 0; i < mistakeCount; i++) {
        pos += r.uint();
        mistakes.push(pos);
    }

    return {
        mode,
        inputStyle,
        startDigit,
        endPos,
        digits,
        livesLeft,
        durationMs,
        splits,
        mistakes,
        chunkTarget,
        threshold,
        challengePassed: challenge === 0 ? null : challenge === 2,
        localDay,
        createdAt,
    };
}

/** "2026-12-11" → "2026-12", the id of the log document a run is stored in. */
export function monthKey(localDay: string): string {
    return localDay.slice(0, 7);
}
