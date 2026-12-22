import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

/** The app's version from the root package.json. */
export function appVersion(): string {
    const pkg: unknown = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));

    return typeof pkg === "object" && pkg !== null && "version" in pkg && typeof pkg.version === "string"
        ? pkg.version
        : "0.0.0";
}

/** The app's version, the commit it was built from, and whether it carries the dev tools. */
export function buildDefines({ devUi = false } = {}): Record<string, string> {
    return {
        __DEV_UI__: String(devUi),
        __APP_VERSION__: JSON.stringify(appVersion()),
        __APP_COMMIT__: JSON.stringify(commit()),
    };
}

// Read from the checked-out tree: in the deploy workflow GITHUB_SHA can name a newer commit than the one built.
function commit(): string {
    try {
        return execSync("git rev-parse --short=7 HEAD", { encoding: "utf8" }).trim();
    } catch {
        return "unknown";
    }
}
