import { Haptics } from "@capacitor/haptics";
import type { VibrationLevel } from "@spidrun/core";

import { isNative } from "./platform";

/** Durations in ms; arrays alternate vibrate and pause, as navigator.vibrate expects. */
export type VibrationPattern = number | number[];

const VIBRATION_SCALE: Record<VibrationLevel, number> = { 0: 0, 1: 0.5, 2: 1, 3: 1.75 };

/** The pattern with each buzz lengthened or shortened for the level; pauses stay as they are. */
export function scaleVibration(pattern: VibrationPattern, level: VibrationLevel): VibrationPattern {
    const scale = (ms: number): number => Math.round(ms * VIBRATION_SCALE[level]);

    return typeof pattern === "number"
        ? scale(pattern)
        : pattern.map((ms, i) => (i % 2 === 0 ? scale(ms) : ms));
}

/** The pattern's vibrations, each with when it starts in ms. */
export function pulses(pattern: VibrationPattern): { at: number; ms: number }[] {
    const steps = typeof pattern === "number" ? [pattern] : pattern;
    const out: { at: number; ms: number }[] = [];
    let at = 0;

    steps.forEach((ms, i) => {
        if (i % 2 === 0) {
            out.push({ at, ms });
        }

        at += ms;
    });

    return out;
}

/** The Android web view ignores navigator.vibrate, so the app plays patterns through the native motor. */
export function vibrate(pattern: VibrationPattern): void {
    if (isNative()) {
        for (const pulse of pulses(pattern)) {
            const buzz = (): void => void Haptics.vibrate({ duration: pulse.ms });

            if (pulse.at === 0) {
                buzz();
            } else {
                window.setTimeout(buzz, pulse.at);
            }
        }
    } else if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate(pattern);
    }
}
