import { defineConfig, type Plugin } from "vite";
import solid from "vite-plugin-solid";

import { appVersion, buildDefines } from "./buildInfo";

/** Writes /version.json, which the Android app reads to offer a newer APK. */
function versionFile(): Plugin {
    return {
        name: "spidrun-version-file",
        generateBundle() {
            this.emitFile({
                type: "asset",
                fileName: "version.json",
                source: `${JSON.stringify({ version: appVersion() })}\n`,
            });
        },
    };
}

export default defineConfig({
    plugins: [solid(), versionFile()],
    define: buildDefines(),
    build: { target: "es2022" },
});
