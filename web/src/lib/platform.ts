import { Capacitor } from "@capacitor/core";

/** True inside the Android app, false on the website. */
export function isNative(): boolean {
    return Capacitor.isNativePlatform();
}
