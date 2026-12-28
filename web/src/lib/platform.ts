import { Capacitor } from "@capacitor/core";

/** True inside the Android app, false on the website. */
export function isNative(): boolean {
    return Capacitor.isNativePlatform();
}

/** False in the Android app and in the website installed as one: they have no front page to go to. */
export function hasFront(): boolean {
    return !isNative() && !matchMedia("(display-mode: standalone)").matches;
}
