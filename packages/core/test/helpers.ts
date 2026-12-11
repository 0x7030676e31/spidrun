import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { createPiDigits, type PiDigits } from "../src/pi/digits";
import type { RunConfig } from "../src/run/types";

const DATA_PATH = fileURLToPath(new URL("../data/pi-100k.txt", import.meta.url));

export const pi: PiDigits = createPiDigits(readFileSync(DATA_PATH, "utf8"));

export function rankedConfig(overrides: Partial<RunConfig> = {}): RunConfig {
    return {
        mode: "ranked",
        inputStyle: "classic",
        startDigit: 1,
        endDigit: null,
        lives: 3,
        lockoutMs: 800,
        idleTimeoutMs: 300_000,
        maxDurationMs: 21_600_000,
        chunkTarget: null,
        ...overrides,
    };
}

export function practiceConfig(overrides: Partial<RunConfig> = {}): RunConfig {
    return rankedConfig({
        mode: "practice",
        lives: null,
        lockoutMs: 0,
        idleTimeoutMs: null,
        maxDurationMs: null,
        ...overrides,
    });
}
