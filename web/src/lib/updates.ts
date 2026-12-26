import { CapacitorHttp } from "@capacitor/core";

import { APK_URL } from "./download";
import { log } from "./log";
import { isNative } from "./platform";

/** Written by the build next to the site. */
const FILE = "/version.json";
const SITE = "https://spidrun.com";

export interface Release {
    version: string;
    /** The oldest version that still works. */
    minimum: string;
}

export interface Update {
    version: string;
    isRequired: boolean;
}

const parts = (version: string): number[] | null =>
    /^\d+\.\d+\.\d+$/.test(version) ? version.split(".").map(Number) : null;

/** False when either isn't an x.y.z version. */
export function isOlder(version: string, than: string): boolean {
    const [a, b] = [parts(version), parts(than)];
    const at = a && b ? a.findIndex((part, i) => part !== b[i]) : -1;

    return a !== null && b !== null && at >= 0 && (a[at] ?? 0) < (b[at] ?? 0);
}

/** Null for anything else, as the page an offline network answers with. */
export function readRelease(said: unknown): Release | null {
    try {
        const { version, minimum } = (typeof said === "string" ? JSON.parse(said) : said) ?? {};

        return typeof version === "string" && typeof minimum === "string" ? { version, minimum } : null;
    } catch {
        return null;
    }
}

export function updateFor({ version, minimum }: Release, current: string, native: boolean): Update | null {
    const isRequired = isOlder(current, minimum);

    // The website is the newest version as soon as it is loaded again.
    return isRequired || (native && isOlder(current, version)) ? { version, isRequired } : null;
}

/** Asks the site. Null when there is nothing newer or no answer. */
export async function findUpdate(): Promise<Update | null> {
    try {
        // The Android app isn't from the site's origin, so a browser request would be refused.
        const said = isNative()
            ? (await CapacitorHttp.get({ url: SITE + FILE, connectTimeout: 10_000, readTimeout: 10_000 }))
                  .data
            : await (await fetch(FILE, { cache: "no-store" })).text();
        const release = readRelease(said);
        log(
            "start",
            () => `the site has ${release ? `${release.version}, from ${release.minimum}` : "no version"}`,
        );

        return release && updateFor(release, __APP_VERSION__, isNative());
    } catch {
        return null;
    }
}

/** The APK opens outside of the app; a page only has to load again. */
export function getUpdate(): void {
    if (isNative()) {
        window.open(APK_URL, "_blank");
    } else {
        location.reload();
    }
}
