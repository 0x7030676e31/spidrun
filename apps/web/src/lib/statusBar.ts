import { StatusBar } from "@capacitor/status-bar";

import { readString, writeString } from "./storage";

/** This device's choice only: another phone, or the web, has its own. */
const STATUS_BAR_KEY = "spidrun:statusBar";

/** Hidden unless turned back on: the clock and icons only take room from the app. */
export function statusBarHidden(): boolean {
    return readString(STATUS_BAR_KEY) !== "shown";
}

export function applyStatusBar(): void {
    void (statusBarHidden() ? StatusBar.hide() : StatusBar.show());
}

export function setStatusBarHidden(hidden: boolean): void {
    writeString(STATUS_BAR_KEY, hidden ? "hidden" : "shown");
    applyStatusBar();
}
