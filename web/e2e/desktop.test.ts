import type { BrowserContext, Page } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";

import { openApp, openSite, type Site, type } from "./browser";
import { button, goHome, toRanked } from "./steps";

let site: Site;
let context: BrowserContext;

beforeAll(async () => {
    site = await openSite();
});

afterAll(() => site.close());

beforeEach(async () => {
    context = await site.browser.newContext({ viewport: { width: 1366, height: 768 } });
});

afterEach(() => context.close());

const current = (page: Page) => page.locator('nav [aria-current="page"]').textContent();
const overflow = (page: Page) =>
    page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("a large window keeps every page a click away, next to the page", async () => {
    const { page, errors } = await openApp(site, context);
    await goHome(page);
    const bar = page.getByRole("navigation", { name: "Main" });

    for (const name of ["Learn", "Ranked", "Stats", "Settings", "Today"]) {
        await bar.getByRole("button", { name, exact: true }).click();
        await expect.poll(() => current(page)).toBe(name);
        expect(await overflow(page)).toBe(0);
    }

    await bar.getByRole("button", { name: /^Profile/ }).click();
    await button(page, "Wardrobe").click();
    await page.getByRole("heading", { name: "Wardrobe" }).waitFor();
    await expect.poll(() => current(page)).toContain("Profile");
    expect(errors).toEqual([]);
});

test("what is opened from a page has its way back in the same place, whatever it is", async () => {
    const { page, errors } = await openApp(site, context);
    await goHome(page);
    const bar = page.getByRole("navigation", { name: "Main" });
    const back = async () => {
        const box = await button(page, "Back").boundingBox();
        return box && [Math.round(box.x), Math.round(box.y)];
    };

    await bar.getByRole("button", { name: /^Profile/ }).click();
    await button(page, "Wardrobe").click();
    await page.getByRole("heading", { name: "Wardrobe" }).waitFor();
    await page.waitForTimeout(500);
    const inWardrobe = await back();

    await bar.getByRole("button", { name: "Settings", exact: true }).click();
    await page.getByRole("button", { name: /^Keyboard/ }).click();
    await page.getByRole("heading", { name: "Keyboard" }).waitFor();
    await expect.poll(back).toEqual(inWardrobe);
    expect(errors).toEqual([]);
});

test("the digits of a run are next to the keypad, and the bar is away", async () => {
    const { page, errors } = await openApp(site, context);
    await goHome(page);
    await toRanked(page);
    await button(page, "Start a run").click();
    await button(page, "Start").click();
    await page.getByLabel("3 of 3 lives left").waitFor();
    await type(page, 1, 5);

    const digit = await page.locator('[data-pos="5"]').boundingBox();
    const key = await page.locator('[data-digit="1"]').boundingBox();
    expect(digit && key && digit.x + digit.width < key.x).toBe(true);
    expect(await page.getByRole("navigation", { name: "Main" }).count()).toBe(0);

    // The count is over the middle of what is under it.
    const middles = await page.locator("main").evaluate((main) =>
        [main.querySelector("header output"), main.children[1]].map((part) => {
            const { left, right } = part?.getBoundingClientRect() ?? { left: 0, right: 0 };
            return Math.round((left + right) / 2);
        }),
    );
    expect(middles[0]).toBe(middles[1]);
    expect(errors).toEqual([]);
});

test("the logo leads to the front page, and Continue leads back", async () => {
    const { page, errors } = await openApp(site, context);
    await goHome(page);

    await page.getByRole("link", { name: "Spidrun's front page" }).click();
    await page.getByRole("heading", { name: "Learn the digits of pi, a few each day" }).waitFor();
    expect(await page.locator("#root main").count()).toBe(0);

    await page.getByRole("button", { name: "Continue" }).first().click();
    await expect.poll(() => current(page)).toBe("Today");
    expect(new URL(page.url()).search).toBe("");
    expect(errors).toEqual([]);
});

test("who made it and which version it is can be found at every size", async () => {
    const { page, errors } = await openApp(site, context);
    await goHome(page);
    const version = page.getByRole("link", { name: /^Version \d+\.\d+\.\d+$/ });
    const author = page.getByRole("link", { name: /^Made by / });
    expect([await version.count(), await author.count()]).toEqual([1, 1]);

    await page.setViewportSize({ width: 360, height: 720 });
    await expect.poll(() => version.count()).toBe(0);
    await page.getByRole("button", { name: /^Profile/ }).click();
    await button(page, "Settings").click();
    await version.waitFor();
    expect([await version.count(), await author.count()]).toEqual([1, 1]);
    expect(errors).toEqual([]);
});
