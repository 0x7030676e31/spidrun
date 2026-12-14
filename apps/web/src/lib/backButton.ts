import { App } from "@capacitor/app";

import { animatedBack } from "./transitions";

export type BackAction = "none" | "back" | "exit";

/** What the Android back button does, once the screen has had its chance to handle it as Escape. */
export function backAction(o: { handled: boolean; path: string; canGoBack: boolean }): BackAction {
    if (o.handled) {
        return "none";
    }

    return o.path === "/" || !o.canGoBack ? "exit" : "back";
}

/**
 * The back button first acts as Escape, so a dialog closes and a run asks before it ends;
 * otherwise it goes back a page, and from Today it leaves the app.
 */
export function listenForBackButton(): void {
    void App.addListener("backButton", ({ canGoBack }) => {
        const escapeKey = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
        const target = document.activeElement ?? document.body;
        const handled = !target.dispatchEvent(escapeKey);

        switch (backAction({ handled, path: window.location.pathname, canGoBack })) {
            case "back":
                animatedBack();
                break;
            case "exit":
                void App.exitApp();
                break;
            case "none":
                break;
        }
    });
}
