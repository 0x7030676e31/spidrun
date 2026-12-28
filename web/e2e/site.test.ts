import type { BrowserContext, Page } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";

import { openSite, type Site } from "./browser";

let site: Site;
let context: BrowserContext;
let page: Page;
let errors: string[];

beforeAll(async () => {
    site = await openSite();
});

afterAll(() => site.close());

beforeEach(async () => {
    context = await site.browser.newContext({ viewport: { width: 1280, height: 800 } });
    page = await context.newPage();
    errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
});

afterEach(async () => {
    expect(errors).toEqual([]);
    await context.close();
});

/** Widths, and the size of normal text: 21 is a phone with its text set large. */
const SIZES = [
    [280, 16],
    [320, 16],
    [360, 21],
    [390, 16],
    [700, 16],
    [861, 16],
    [1280, 16],
] as const;

const said = (text: string) => page.locator("[data-say]").filter({ hasText: text }).waitFor();

test("the welcome teaches ten digits without moving, and then starts the app", async () => {
    await page.goto(site.url);
    const card = page.locator("[data-try]");
    const before = await card.boundingBox();

    await said("Follow the path");
    await page.keyboard.type("14159");
    await said("Now from memory");
    await page.keyboard.type("17");
    await said("It's 4");
    await page.keyboard.type("4159");
    await said("One mistake. Once more");
    await page.waitForTimeout(800);

    for (const digit of "14159") {
        await page.locator(`[data-digit="${digit}"]`).click();
        // Playwright scrolls the page by itself when it has to wait for a key that is still coming up.
        await page.locator("[data-pressed]").waitFor({ state: "detached" });
        await page.waitForTimeout(100);
    }

    await said("Five from memory!");
    expect(await card.boundingBox()).toEqual(before);

    await page.getByRole("button", { name: "Next five" }).click();
    await page.keyboard.type("26535");
    await said("Now from memory");
    await page.keyboard.type("26535");
    await said("Both together");
    await page.keyboard.type("1415926535");
    await said("Ten from memory!");
    expect(await card.boundingBox()).toEqual(before);

    await page.getByRole("button", { name: "Keep going" }).click();
    await page.locator("#root main").waitFor();
    expect(await page.locator("#welcome").count()).toBe(0);
});

test("a guest meets the welcome again in a new tab, and this one stays in the app", async () => {
    await page.goto(site.url);
    await page.getByRole("button", { name: "Start learning" }).first().click();
    await page.getByRole("button", { name: "Skip" }).click();
    await page.getByRole("button", { name: "I already know some digits" }).waitFor();

    await page.reload();
    await page.getByRole("button", { name: "I already know some digits" }).waitFor();

    const other = await page.context().newPage();
    await other.goto(site.url);
    await other.getByRole("button", { name: "Continue" }).first().click();
    await other.getByRole("button", { name: "I already know some digits" }).waitFor();
});

test("someone who is signed in is offered the app instead of signing in again", async () => {
    await page.goto(`${site.url}privacy.html`);
    await page.getByRole("link", { name: "Sign in" }).waitFor();
    expect(await page.getByRole("link", { name: "Open the app" }).count()).toBe(0);

    await page.evaluate(() => localStorage.setItem("spidrun:person", "{}"));
    await page.reload();
    await page.getByRole("link", { name: "Open the app" }).waitFor();
    expect(await page.getByRole("link", { name: "Sign in" }).count()).toBe(0);

    // The logo leads to the landing page, not into the app.
    await page.getByRole("link", { name: "Spidrun home" }).click();
    await page.getByRole("heading", { name: "Learn the digits of pi, a few each day" }).waitFor();
    expect(await page.locator("#root main").count()).toBe(0);
});

test("Start learning on another page opens the app at once", async () => {
    await page.goto(`${site.url}how-to-memorize-pi.html`);
    await page.getByRole("link", { name: "Start learning" }).click();
    await page.locator("#root main").waitFor();
    expect(new URL(page.url()).search).toBe("");
});

test("the digits page finds a number, steps through its matches and says when there's none", async () => {
    await page.goto(`${site.url}pi-digits.html`);
    const answer = page.locator("[data-answer]");

    await page.getByLabel(/Find a number/).fill("14.03");
    await page.keyboard.press("Enter");
    await answer.filter({ hasText: "at digit 6,053, 1 of 10" }).waitFor();
    expect(await page.locator("[data-hit]").getAttribute("data-pos")).toBe("6001");

    await page.getByRole("button", { name: "Previous match" }).click();
    await answer.filter({ hasText: "10 of 10" }).waitFor();
    expect(await page.locator("[data-hit]").count()).toBe(0);

    await page.getByLabel(/Find a number/).fill("12345678");
    await page.keyboard.press("Enter");
    await answer.filter({ hasText: "isn't in the first 100,000 digits" }).waitFor();
});

test("the public pages fit every width without scrolling sideways", async () => {
    for (const path of [
        "",
        "pi-digits.html",
        "how-to-memorize-pi.html",
        "privacy.html",
        "terms.html",
        "404.html",
    ]) {
        for (const [width, text] of SIZES) {
            await page.setViewportSize({ width, height: 800 });
            await page.goto(site.url + path);
            await page.addStyleTag({ content: `html { font-size: ${text}px }` });
            const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
            expect(over, `${path || "home"} at ${width}, text ${text}`).toBeLessThanOrEqual(0);
        }
    }
});
