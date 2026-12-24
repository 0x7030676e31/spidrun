import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core";
import { type PreviewServer, preview } from "vite";

const BROWSERS = [process.env.CHROME_PATH, "/usr/bin/chromium", "/usr/bin/google-chrome"];

const INTROS = ["learn", "pass", "checkpoint", "ranked", "mercy", "free", "review", "sequence"];

export const DIGITS = readFileSync(
    resolve(import.meta.dirname, "../../core/data/pi-100k.txt"),
    "utf8",
).trim();

export interface Site {
    url: string;
    browser: Browser;
    close(): Promise<void>;
}

export async function openSite(): Promise<Site> {
    const executablePath = BROWSERS.find((path) => path !== undefined && existsSync(path));

    if (executablePath === undefined) {
        throw new Error("no Chromium found; set CHROME_PATH");
    }

    const server: PreviewServer = await preview({
        root: resolve(import.meta.dirname, ".."),
        logLevel: "error",
        preview: { port: 0 },
    });
    const browser = await chromium.launch({ executablePath });

    return {
        url: server.resolvedUrls?.local[0] ?? "",
        browser,
        async close() {
            await browser.close();
            await server.close();
        },
    };
}

/**
 * Opens the app past the website's welcome. Page errors fail the test through `errors`.
 * Runs begin right away, unless a test is about what is explained before the first ones.
 */
export async function openApp(
    site: Site,
    context: BrowserContext,
    { explains = false } = {},
): Promise<{ page: Page; errors: string[] }> {
    const page = await context.newPage();

    if (!explains) {
        await page.addInitScript(
            (ids) => localStorage.setItem("spidrun:intros", JSON.stringify(ids)),
            INTROS,
        );
    }

    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(site.url);

    const welcome = page.locator("[data-welcome-start]").first();

    if (await welcome.isVisible()) {
        await welcome.click();
    }

    await page.locator("main").waitFor();

    return { page, errors };
}

export async function type(page: Page, from: number, to: number): Promise<void> {
    await page.keyboard.type(DIGITS.slice(from - 1, to));
}

/** Presses a key that is never right at `pos`. */
export async function miss(page: Page, pos: number): Promise<void> {
    await page.keyboard.press(DIGITS[pos - 1] === "9" ? "8" : "9");
}

/** The numbers on screen, by name. */
export function stats(page: Page): Promise<Record<string, string>> {
    return page.evaluate(() =>
        Object.fromEntries(
            [...document.querySelectorAll<HTMLElement>("[data-stat]")].map((el) => [
                el.dataset.stat,
                el.textContent,
            ]),
        ),
    );
}
