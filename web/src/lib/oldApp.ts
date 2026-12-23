/** What the app before the rewrite kept in localStorage. Its progress isn't carried over. */
const OLD_KEYS = [
    "celebrated",
    "installDismissed",
    "palette",
    "pendingMerge",
    "rankedMode",
    "snapshot",
    "statsMetric",
    "statsRange",
    "statusBar",
    "theme",
    "unsavedRuns",
    "updateDismissed",
].map((name) => `spidrun:${name}`);

/** Clears it away, so a returning browser never shows progress that no longer exists. */
export function forgetOldApp(): void {
    try {
        for (const key of OLD_KEYS) {
            localStorage.removeItem(key);
        }
    } catch {
        // Storage is blocked, so there is nothing of the old app either.
    }
}
