import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import solid from "vite-plugin-solid";

import { appVersion, buildDefines } from "./buildInfo";
import { robotsTxt, sitemapXml } from "./site/pages";
import { PAGE_FILES, renderHtml } from "./site/render";
import { headersFile, redirectsFile } from "./site/routes";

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

/** Fills the site pages from site/ and writes the files crawlers and Cloudflare read. */
function sitePages(): Plugin {
    const pi = readFileSync(resolve(__dirname, "../../packages/core/data/pi-100k.txt"), "utf8").trim();
    const files: Record<string, string> = {
        "robots.txt": robotsTxt(),
        "sitemap.xml": sitemapXml(),
        _redirects: redirectsFile(),
        _headers: headersFile(),
    };

    return {
        name: "spidrun-site-pages",
        transformIndexHtml: (html, ctx) => renderHtml(html, ctx.path, pi),
        configureServer(server) {
            // The dev server answers /pi-digits with the app; point it at the page instead, as Cloudflare does.
            server.middlewares.use((req, _res, next) => {
                const page = `${req.url?.split("?")[0]}.html`;

                if (page !== "/index.html" && page in PAGE_FILES) {
                    req.url = page;
                }

                next();
            });
        },
        generateBundle() {
            for (const [fileName, source] of Object.entries(files)) {
                this.emitFile({ type: "asset", fileName, source });
            }
        },
    };
}

// `--mode dev` builds the app with the dev tools. The dev server always has them, any other build never does.
export default defineConfig(({ command, mode, isPreview }) => ({
    plugins: [solid(), versionFile(), sitePages()],
    define: buildDefines({ devUi: mode === "dev" || (command === "serve" && !isPreview) }),
    build: {
        outDir: mode === "dev" ? "dist-dev" : "dist",
        target: "es2022",
        rollupOptions: {
            input: Object.keys(PAGE_FILES).map((file) => resolve(__dirname, file.slice(1))),
        },
    },
}));
