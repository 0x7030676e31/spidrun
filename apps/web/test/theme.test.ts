import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { applyTheme, storedTheme, THEME_KEY } from "../src/lib/theme";

afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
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

    it("applies the light tokens by choice, or by the OS when following the system", () => {
        const tokens = readFileSync(resolve(import.meta.dirname, "../src/styles/tokens.scss"), "utf8");

        expect(tokens).toContain(':root[data-theme="light"]');
        expect(tokens).toMatch(
            /@media \(prefers-color-scheme: light\)[^{]*\{\s*:root\[data-theme="system"\]/,
        );
    });
});
