import type { BrowserContext, Page } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";

import { DIGITS, miss, openApp, openSite, type Site, type } from "./browser";
import { button, endRun, goHome, pastResult, toRanked } from "./steps";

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

const reached = (page: Page) => page.locator("header output b").textContent();
const ahead = async (page: Page) => (await page.locator('[data-look="ahead"]').allTextContents()).join("");

/** From the room, where the line under Start leads to the keyboard's settings. */
async function pickRunway(page: Page): Promise<void> {
    await toRanked(page);
    await button(page, "Start a run").click();
    await button(page, "Classic keypad · Change").click();
    await page.getByRole("radio", { name: "Runway" }).click();
    await page.keyboard.press("Escape");
    await button(page, "Runway keypad · Change").waitFor();
}

test("digits typed ahead count once they're checked, up to the first wrong one", async () => {
    const { page, errors } = await openApp(site, context);
    await goHome(page);
    await pickRunway(page);
    await button(page, "Start").click();
    await page.getByLabel("3 of 3 lives left").waitFor();

    await type(page, 1, 4);
    await miss(page, 5);
    await type(page, 6, 9);
    expect(await reached(page)).toBe("0");
    expect((await ahead(page)).length).toBe(9);
    expect(await page.getByLabel("3 of 3 lives left").count()).toBe(1);

    await page.keyboard.press("Enter");
    await page.getByLabel("2 of 3 lives left").waitFor();
    expect(await reached(page)).toBe("4");
    expect(await ahead(page)).toBe(DIGITS.slice(5, 9));

    // The next digit takes the wrong one's place, and the two keys on the screen do the rest.
    await page.waitForTimeout(350);
    await type(page, 5, 5);
    await type(page, 10, 11);
    await button(page, "Delete").click();
    await button(page, "Check").click();
    await page.waitForFunction(() => document.querySelector("header output b")?.textContent === "10");
    expect(await ahead(page)).toBe("");

    await type(page, 11, 13);
    await page.keyboard.press("Escape");
    await page.getByText("What you haven't checked doesn't.").waitFor();
    await button(page, "Keep going").click();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await endRun(page);
    expect(await page.locator('[data-stat="reached"]').textContent()).toBe("10");
    await pastResult(page, "Done");
    expect(errors).toEqual([]);
});

test("a lesson goes on after each check, and No Mercy stays Classic", async () => {
    const { page, errors } = await openApp(site, context);
    await goHome(page);
    await pickRunway(page);
    await page.getByRole("radio", { name: "No Mercy" }).click();
    await button(page, "Classic keypad only").waitFor();
    await button(page, "Bring it on").click();
    await page.getByRole("heading", { name: "One mistake" }).waitFor({ state: "detached" });
    expect(await button(page, "Check").count()).toBe(0);
    await page.keyboard.press("Escape");

    await page.reload();
    await button(page, "Learn").click();
    await page.locator('button[data-state="now"]').click();
    await button(page, "Start section 1").click();
    await page.getByRole("progressbar").waitFor();
    // Copied first, then from memory.
    const group = await page.locator('[data-look="shown"]').count();
    await type(page, 1, group);
    await page.waitForTimeout(500);
    expect(await page.locator('[data-look="ahead"]').count()).toBe(group);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelectorAll('[data-look="slot"]').length > 0);
    await page.waitForTimeout(500);
    await type(page, 1, group);
    await button(page, "Check").click();
    await button(page, "Continue").waitFor();
    expect(errors).toEqual([]);
});
