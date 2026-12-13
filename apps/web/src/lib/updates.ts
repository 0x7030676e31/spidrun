import { CapacitorHttp } from "@capacitor/core";

/** Written by the build next to the site; see vite.config.ts. */
export const VERSION_URL = "https://spidrun.com/version.json";

function parts(version: string): number[] | null {
    const split = version.split(".").map(Number);

    return split.length === 3 && split.every(Number.isInteger) ? split : null;
}

/** True when `latest` is a later x.y.z than `current`. */
export function isNewer(latest: string, current: string): boolean {
    const a = parts(latest);
    const b = parts(current);

    if (a === null || b === null) {
        return false;
    }

    for (let i = 0; i < 3; i++) {
        if ((a[i] ?? 0) !== (b[i] ?? 0)) {
            return (a[i] ?? 0) > (b[i] ?? 0);
        }
    }

    return false;
}

let checked: Promise<string | null> | null = null;

/** The site's version, asked once per launch unless `fresh`; null offline. */
export function latestVersion(fresh = false): Promise<string | null> {
    if (fresh || checked === null) {
        checked = fetchLatestVersion();
    }

    return checked;
}

// Native HTTP, because the app's own origin isn't the site's.
async function fetchLatestVersion(): Promise<string | null> {
    try {
        const response = await CapacitorHttp.get({ url: VERSION_URL });
        const data: unknown = typeof response.data === "string" ? JSON.parse(response.data) : response.data;

        return typeof data === "object" &&
            data !== null &&
            "version" in data &&
            typeof data.version === "string"
            ? data.version
            : null;
    } catch {
        return null;
    }
}
