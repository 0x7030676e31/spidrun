import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

/** The app's version from the root package.json, and the commit it was built from. */
export function buildDefines(): Record<string, string> {
    const pkg: unknown = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
    const version =
        typeof pkg === "object" && pkg !== null && "version" in pkg && typeof pkg.version === "string"
            ? pkg.version
            : "0.0.0";

    return {
        __APP_VERSION__: JSON.stringify(version),
        __APP_COMMIT__: JSON.stringify(commit()),
    };
}

function commit(): string {
    const fromCi = process.env.GITHUB_SHA;

    if (fromCi !== undefined && fromCi !== "") {
        return fromCi.slice(0, 7);
    }

    try {
        return execSync("git rev-parse --short=7 HEAD", { encoding: "utf8" }).trim();
    } catch {
        return "unknown";
    }
}
