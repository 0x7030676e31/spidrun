import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";

import { onAppResume } from "./appResume";
import { listenForBackButton } from "./backButton";
import { applyStatusBar } from "./statusBar";

const darkQuery = (): MediaQueryList => window.matchMedia("(prefers-color-scheme: dark)");

function isDark(): boolean {
    const theme = document.documentElement.dataset.theme;

    return theme === "dark" || (theme !== "light" && darkQuery().matches);
}

/** Light status bar icons over the dark theme, dark ones over the light theme. */
function syncStatusBar(): void {
    void StatusBar.setStyle({ style: isDark() ? Style.Dark : Style.Light });
}

/** The Android app's native parts: back button, status bar, splash. Call once the first screen has rendered. */
export function startNativeShell(): void {
    listenForBackButton();
    syncStatusBar();
    // Android can bring the bar back while the app is away, so it's hidden again on return.
    applyStatusBar();
    onAppResume(applyStatusBar);
    new MutationObserver(syncStatusBar).observe(document.documentElement, {
        attributeFilter: ["data-theme"],
    });
    darkQuery().addEventListener("change", syncStatusBar);
    void SplashScreen.hide();
}
