import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

import { isNative } from "./platform";

export type Feedback = "key" | "wrong" | "score" | "level" | "flame";

const BUZZ: Record<Feedback, number> = { key: 8, wrong: 40, score: 12, level: 28, flame: 36 };

/** Says what happened; how it feels on this device is decided here and nowhere else. */
export function feedback(what: Feedback): void {
    if (!isNative()) {
        navigator.vibrate?.(BUZZ[what]);
    } else if (what === "key") {
        void Haptics.vibrate({ duration: BUZZ.key });
    } else if (what === "wrong") {
        void Haptics.notification({ type: NotificationType.Error });
    } else {
        void Haptics.impact({ style: what === "score" ? ImpactStyle.Light : ImpactStyle.Heavy });
    }
}
