import type { BrowserContext, Page } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";

import { openApp, openSite, type Site, type } from "./browser";
import { button, endRun, firstRun, goHome, pastResult, toRanked } from "./steps";

let site: Site;
let context: BrowserContext;

beforeAll(async () => {
    site = await openSite();
});

afterAll(() => site.close());

beforeEach(async () => {
    context = await site.browser.newContext({
        viewport: { width: 412, height: 860 },
        colorScheme: "dark",
    });
});

afterEach(() => context.close());

const look = (page: Page) =>
    page.evaluate(() => {
        const { theme, palette } = document.documentElement.dataset;

        return { theme, palette, ground: getComputedStyle(document.body).backgroundColor };
    });

/** Someone who comes back, so the app doesn't greet them again. */
async function playOnce(page: Page): Promise<void> {
    await firstRun(page, 12);
    await endRun(page);
    await pastResult(page, "Done");
}

async function toSettings(page: Page): Promise<void> {
    await page.getByRole("button", { name: /^Profile/ }).click();
    await button(page, "Settings").click();
    await page.getByRole("heading", { name: "App color" }).waitFor();
}

async function startRanked(page: Page): Promise<void> {
    await toRanked(page);
    await button(page, "Start a run").click();
    await button(page, "Start").click();
    await page.getByLabel("3 of 3 lives left").waitFor();
}

const keys = (page: Page) =>
    page.evaluate(() =>
        [...document.querySelectorAll("button")]
            .map((el) => el.textContent.trim())
            .filter((text) => /^\d$/.test(text))
            .join(""),
    );

test("the color and the theme change at once and are kept", async () => {
    const { page, errors } = await openApp(site, context);
    await playOnce(page);
    const { ground } = await look(page);

    await toSettings(page);
    await page.getByRole("radio", { name: "Grape" }).click();
    await page.getByRole("radio", { name: "Light" }).click();
    const picked = await look(page);
    expect(picked).toMatchObject({ theme: "light", palette: "grape" });
    expect(picked.ground).not.toBe(ground);

    // Twice, because a start also clears what the old app left behind.
    for (let start = 0; start < 2; start++) {
        await page.reload();
        await button(page, "Today").waitFor();
        expect(await look(page)).toEqual(picked);
    }

    // Back goes to the profile first.
    await toSettings(page);
    expect(await page.getByRole("radio", { name: "Grape" }).getAttribute("aria-checked")).toBe("true");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^Goal/ }).waitFor();
    expect(errors).toEqual([]);
});

test("a run shows the way to the goal and the time, unless told not to", async () => {
    const { page, errors } = await openApp(site, context);
    await playOnce(page);
    await startRanked(page);
    await type(page, 1, 3);
    expect(await page.getByText("0:0").count()).toBeGreaterThan(0);
    expect(await page.locator("main [data-size='line']").count()).toBe(1);
    await endRun(page);
    await pastResult(page, "Done");

    await toSettings(page);
    await page.getByRole("switch", { name: /^Show the time/ }).click();
    await page.getByRole("switch", { name: /^Show goal progress/ }).click();
    await startRanked(page);
    await type(page, 1, 10);
    expect(await page.locator("main [data-size='line']").count()).toBe(0);
    expect(await page.getByText("0:0").count()).toBe(0);
    expect(errors).toEqual([]);
});

test("the keypad can be changed in the middle of a run without typing into it", async () => {
    const { page, errors } = await openApp(site, context);
    await goHome(page);
    await startRanked(page);
    await type(page, 1, 5);
    expect(await keys(page)).toBe("1234567890");

    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^Keyboard/ }).click();
    await page.getByRole("radio", { name: "7 8 9 on top" }).click();
    await page.keyboard.type("777");
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "detached" });
    expect(await keys(page)).toBe("7894561230");
    expect(await page.getByLabel("3 of 3 lives left").count()).toBe(1);

    await type(page, 6, 8);
    await endRun(page);
    expect(await page.locator('[data-stat="reached"]').textContent()).toBe("8");
    await pastResult(page, "Done");
    await page.reload();
    await startRanked(page);
    expect(await keys(page)).toBe("7894561230");
    expect(errors).toEqual([]);
});
