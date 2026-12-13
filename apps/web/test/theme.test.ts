import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
    applyPalette,
    applyTheme,
    PALETTE_KEY,
    storedPalette,
    storedTheme,
    THEME_KEY,
} from "../src/lib/theme";

afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    delete document.documentElement.dataset.palette;
});

describe("theme", () => {
    it("marks the document and remembers the choice", () => {
        applyTheme("light");

        expect(document.documentElement.dataset.theme).toBe("light");
        expect(storedTheme()).toBe("light");
    });

    it("falls back to system for a missing or unknown stored value", () => {
        expect(storedTheme()).toBe("system");

        localStorage.setItem(THEME_KEY, "x");

        expect(storedTheme()).toBe("system");
    });

    it("marks the palette and remembers it, falling back to lime", () => {
        expect(storedPalette()).toBe("lime");

        applyPalette("ember");

        expect(document.documentElement.dataset.palette).toBe("ember");
        expect(storedPalette()).toBe("ember");

        localStorage.setItem(PALETTE_KEY, "teal");

        expect(storedPalette()).toBe("lime");
    });

    it("applies the stored palette before first paint", () => {
        const html = readFileSync(resolve(import.meta.dirname, "../index.html"), "utf8");

        expect(html).toContain('localStorage.getItem("spidrun:palette")');
        expect(html).toContain("dataset.palette");
    });

    it("defines accent tokens for every palette but lime", () => {
        const tokens = readFileSync(resolve(import.meta.dirname, "../src/styles/tokens.scss"), "utf8");

        for (const palette of ["ocean", "ember", "grape", "rose"]) {
            expect(tokens).toContain(`[data-palette="${palette}"]`);
        }
    });

    it("applies the light tokens by choice, or by the OS when following the system", () => {
        const tokens = readFileSync(resolve(import.meta.dirname, "../src/styles/tokens.scss"), "utf8");

        expect(tokens).toContain(':root[data-theme="light"]');
        expect(tokens).toMatch(
            /@media \(prefers-color-scheme: light\)[^{]*\{\s*:root\[data-theme="system"\]/,
        );
    });
});
