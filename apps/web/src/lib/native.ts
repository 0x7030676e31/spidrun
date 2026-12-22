import { App } from "@capacitor/app";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";

const dark = window.matchMedia("(prefers-color-scheme: dark)");

/** Android can bring the bar back while the app is away, so this runs again on return. */
function hideStatusBar(): void {
    void StatusBar.setStyle({ style: dark.matches ? Style.Dark : Style.Light });
    void StatusBar.hide();
}

/** Android's back button acts as Escape first; when nothing on the screen takes it, the app goes to the background. */
function goBack(): void {
    const back = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });

    if (window.dispatchEvent(back)) {
        void App.minimizeApp();
    }
}

/** The Android app's own parts. Call once the first screen is drawn. */
export function startNative(): void {
    void App.addListener("backButton", goBack);
    void App.addListener("resume", hideStatusBar);
    dark.addEventListener("change", hideStatusBar);
    hideStatusBar();
    void SplashScreen.hide();
}
