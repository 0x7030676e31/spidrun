import { Haptics } from "@capacitor/haptics";

import { isNative } from "./platform";
import { buzzStrength, NORMAL_BUZZ } from "./settings";

/** How long each lasts at the normal strength, in ms. */
const BUZZ = {
    key: 8,
    wrong: 40,
    score: 12,
    level: 28,
    flame: 36,
    knock: 14,
    better: 30,
    open: 40,
    coin: 6,
    claim: 16,
    test: 30,
} as const;
export type Feedback = keyof typeof BUZZ;

/** Chrome on a laptop has `vibrate` too, and nothing in it that could. */
export const canBuzz = (): boolean =>
    isNative() || (typeof navigator.vibrate === "function" && matchMedia("(pointer: coarse)").matches);

/** Says what happened; how it feels on this device is decided here and nowhere else. */
export function feedback(what: Feedback): void {
    const duration = Math.round((BUZZ[what] * buzzStrength()) / NORMAL_BUZZ);

    if (duration === 0) {
        return;
    }

    if (isNative()) {
        void Haptics.vibrate({ duration });
    } else {
        navigator.vibrate?.(duration);
    }
}
