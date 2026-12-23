import { Capacitor } from "@capacitor/core";

/** True inside the Android app, false on the website. */
export function isNative(): boolean {
    return Capacitor.isNativePlatform();
}

/** True for a browser on an Android device, where the APK can be installed. */
export function isAndroidBrowser(userAgent: string = navigator.userAgent): boolean {
    return /\bAndroid\b/.test(userAgent);
}
