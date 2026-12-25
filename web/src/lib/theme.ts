import type { Theme } from "./settings";

const GROUND = { dark: "#11171b", light: "#f7f9fa" } as const;
const dark = window.matchMedia("(prefers-color-scheme: dark)");

export function isDark(theme: Theme): boolean {
    return theme === "system" ? dark.matches : theme === "dark";
}

/** What every page lies on. */
export const groundOf = (theme: Theme): string => GROUND[isDark(theme) ? "dark" : "light"];

/** Calls `changed` whenever the device goes over to its other theme. */
export function watchDevice(changed: () => void): void {
    dark.addEventListener("change", changed);
}

/** Colors the page and the browser's own bar. */
export function applyTheme(theme: Theme): void {
    document.documentElement.dataset.theme = theme;

    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
        const own = meta.media.includes("dark") ? "dark" : "light";
        meta.content = GROUND[theme === "system" ? own : theme];
    }
}
