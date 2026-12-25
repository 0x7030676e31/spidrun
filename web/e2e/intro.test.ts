import type { BrowserContext } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";

import { openApp, openSite, type Site, type } from "./browser";
import { button, finishLesson, pastResult, stopShowing } from "./steps";

let site: Site;
let context: BrowserContext;

beforeAll(async () => {
    site = await openSite();
});

afterAll(() => site.close());

beforeEach(async () => {
    context = await site.browser.newContext({ viewport: { width: 412, height: 860 } });
});

afterEach(() => context.close());

const explains = { explains: true };

test("the first lesson is explained once, and closing that is not a start", async () => {
    const { page, errors } = await openApp(site, context, explains);
    const first = page.getByRole("heading", { name: "A few digits at a time" });
    await button(page, "Start from the beginning").click();
    await first.waitFor();
    await button(page, "Close").click();
    await button(page, "Start from the beginning").click();
    await first.waitFor();

    await button(page, "Next").click();
    await page.getByRole("img", { name: "2 of 3" }).waitFor();
    await page.keyboard.press("ArrowRight");
    await page.getByRole("img", { name: "3 of 3" }).waitFor();
    await button(page, "Start").click();
    await page.getByRole("progressbar").waitFor();

    await page.keyboard.press("Escape");
    await button(page, "Learn").click();
    await page.locator('button[data-state="now"]').click();
    await button(page, "Start section 1").click();
    await page.getByRole("progressbar").waitFor();
    expect(await first.count()).toBe(0);
    expect(errors).toEqual([]);
});

test("the offer needs no slides after it, and all of them can be looked at again in Settings", async () => {
    const { page, errors } = await openApp(site, context, explains);
    await button(page, "I already know some").click();
    await button(page, "Start").click();
    await page.getByLabel("3 of 3 lives left").waitFor();
    await type(page, 1, 175);
    await stopShowing(page);
    await pastResult(page, "See your path");
    await page.locator('button[data-state="now"]').click();
    await button(page, "Continue section 4").click();
    await button(page, "Skip").click();
    await page.getByRole("progressbar").waitFor();
    await finishLesson(page);
    await pastResult(page, "Try it now");
    await page.locator("[data-caret]").waitFor();
    expect(await page.getByRole("heading", { name: "All 100 from memory" }).count()).toBe(0);
    await page.keyboard.press("Escape");
    await button(page, "Ranked").waitFor();
    expect(await page.locator("[data-actions]").count()).toBe(0);

    await page.getByRole("button", { name: /^Profile/ }).click();
    await button(page, "Settings").click();
    await page.getByRole("button", { name: /^How it works/ }).click();
    await page.getByRole("button", { name: /^No Mercy/ }).click();
    await button(page, "Next").click();
    await button(page, "Done").click();
    await page.getByRole("button", { name: /^No Mercy/ }).waitFor();
    expect(errors).toEqual([]);
});
