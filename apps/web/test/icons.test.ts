import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const web = resolve(import.meta.dirname, "..");
const html = readFileSync(resolve(web, "index.html"), "utf8");

describe("app icons", () => {
    it("links a favicon, an Apple touch icon and a manifest that exist", () => {
        for (const href of ["/favicon.svg", "/apple-touch-icon.png", "/manifest.webmanifest"]) {
            expect(html).toContain(`href="${href}"`);
            expect(existsSync(resolve(web, "public", href.slice(1)))).toBe(true);
        }
    });

    it("lists 192 and 512 px icons in the manifest", () => {
        const manifest = JSON.parse(readFileSync(resolve(web, "public/manifest.webmanifest"), "utf8"));

        expect(manifest.name).toBe("spidrun");
        expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(
            expect.arrayContaining(["192x192", "512x512"]),
        );

        for (const icon of manifest.icons as { src: string }[]) {
            expect(existsSync(resolve(web, "public", icon.src.slice(1)))).toBe(true);
        }
    });
});
