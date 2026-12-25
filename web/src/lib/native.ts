import { App } from "@capacitor/app";
import { SystemBars, SystemBarsStyle } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar } from "@capacitor/status-bar";
import { createEffect, createRoot } from "solid-js";

import { outside } from "../outside/plugin";
import { openLink } from "./links";
import { log } from "./log";
import { theme } from "./settings";
import { groundOf, isDark, watchDevice } from "./theme";

/**
 * Android's own buttons are drawn over the page, so they need the page's theme. An older WebView leaves room for them and
 * the camera, where the window shows.
 */
function colorBars(): void {
    void SystemBars.setStyle({ style: isDark(theme()) ? SystemBarsStyle.Dark : SystemBarsStyle.Light });
    void outside()?.setGround({ color: groundOf(theme()) });
}

/** Android can bring the bar back while the app is away, so this runs again on return. */
function dressScreen(): void {
    colorBars();
    void StatusBar.hide();
}

/** Android's back button acts as Escape first; when nothing on the screen takes it, the app goes to the background. */
function goBack(): void {
    const back = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });

    const isFree = window.dispatchEvent(back);
    log("phone", () => (isFree ? "Back puts the app away" : "Back is taken by the screen"));

    if (isFree) {
        void App.minimizeApp();
    }
}

/** The Android app's own parts. Call once the first screen is drawn. */
export function startNative(): void {
    void App.addListener("backButton", goBack);
    void App.addListener("resume", dressScreen);
    // Also told about the link that started the app.
    void App.addListener("appUrlOpen", ({ url }) => openLink(url));
    watchDevice(colorBars);
    dressScreen();
    createRoot(() => createEffect(colorBars));
    void SplashScreen.hide();
}
