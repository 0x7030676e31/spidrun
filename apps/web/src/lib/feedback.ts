import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

import { isNative } from "./platform";

export type Feedback = "wrong" | "score" | "level" | "flame";

const BUZZ: Record<Feedback, number> = { wrong: 40, score: 12, level: 28, flame: 36 };

/** Says what happened; how it feels on this device is decided here and nowhere else. */
export function feedback(what: Feedback): void {
    if (!isNative()) {
        navigator.vibrate?.(BUZZ[what]);
    } else if (what === "wrong") {
        void Haptics.notification({ type: NotificationType.Error });
    } else {
        void Haptics.impact({ style: what === "score" ? ImpactStyle.Light : ImpactStyle.Heavy });
    }
}
