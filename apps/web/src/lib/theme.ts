import { PALETTES, type Palette, type Theme } from "@spidrun/core";

import { readString, writeString } from "./storage";

/** Mirrors the synced profile setting so index.html can apply it before first paint. */
export const THEME_KEY = "spidrun:theme";
export const PALETTE_KEY = "spidrun:palette";

const THEMES: readonly Theme[] = ["system", "dark", "light"];
const BACKGROUND: Record<"dark" | "light", string> = { dark: "#11171b", light: "#f4f6f7" };

function isTheme(value: string | null): value is Theme {
    return THEMES.some((theme) => theme === value);
}

export function storedTheme(): Theme {
    const value = readString(THEME_KEY);

    return isTheme(value) ? value : "system";
}

export function applyTheme(theme: Theme): void {
    document.documentElement.dataset.theme = theme;
    writeString(THEME_KEY, theme);
    syncThemeColor(theme);
}

export function syncThemeColor(theme: Theme): void {
    // "system" keeps both media-scoped metas; a fixed theme points both at its own colour.
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
        const scheme = meta.getAttribute("media")?.includes("light") ? "light" : "dark";

        meta.content = BACKGROUND[theme === "system" ? scheme : theme];
    }
}

export function storedPalette(): Palette {
    const value = readString(PALETTE_KEY);

    return PALETTES.find((palette) => palette === value) ?? "lime";
}

export function applyPalette(palette: Palette): void {
    document.documentElement.dataset.palette = palette;
    writeString(PALETTE_KEY, palette);
}
