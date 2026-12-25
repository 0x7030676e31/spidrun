type Area = "start" | "tap" | "screen" | "sheet" | "game" | "account" | "sync" | "phone" | "share";

/**
 * One line about what the app's logic just did, for whoever tests the dev build. Any other build has none of it.
 * Plain text only: Android's log can't show objects. Nothing personal, as logs get passed around.
 */
export function log(area: Area, say: () => string): void {
    if (__DEV_UI__) {
        console.info(`[${area}] ${say()}`);
    }
}
