import type { BrowserContext } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";

import { openApp, openSite, type Site, type } from "./browser";
import { button, endRun, goHome, pastResult } from "./steps";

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

test("the first run starts the stats, and its day and the chart say the same", async () => {
    const { page, errors } = await openApp(site, context);
    await goHome(page);
    await button(page, "Stats").click();
    await page.getByRole("heading", { name: "Your first run starts it" }).waitFor();
    await button(page, "Start a run").click();
    await button(page, "Start").click();
    await page.getByLabel("3 of 3 lives left").waitFor();
    await type(page, 1, 12);
    await endRun(page);
    await pastResult(page, "Done");

    const today = page.locator("button[data-today]");
    expect(await today.getAttribute("aria-label")).toContain("streak day");
    await today.click();
    await page.getByRole("heading", { name: "Today" }).waitFor();
    await page.getByText("12 digits in under a minute", { exact: true }).waitFor();
    expect(await page.getByRole("listitem").filter({ hasText: "Ranked" }).textContent()).toBe("Ranked12");
    await today.click();
    await expect.poll(() => page.getByRole("heading", { name: "Today" }).count()).toBe(0);

    const chart = page.getByRole("slider");
    await page.getByText("Furthest in 30 days").waitFor();
    await chart.focus();
    await page.keyboard.press("End");
    expect(await chart.getAttribute("aria-valuetext")).toBe("Today: 12 digits");
    await page.keyboard.press("ArrowLeft");
    expect(await chart.getAttribute("aria-valuetext")).toContain("nothing typed");
    // Escape lets the day go and stays on the page.
    await page.keyboard.press("Escape");
    await page.getByText("Furthest in 30 days").waitFor();

    await page.keyboard.press("End");
    await button(page, "See the day").click();
    await page.getByRole("heading", { name: "Today" }).waitFor();

    await page.getByRole("button", { name: /show the year/ }).click();
    expect(await page.getByRole("button", { name: /streak on 1 day/ }).count()).toBe(1);
    await page.getByRole("button", { name: /streak on 1 day/ }).click();
    await today.waitFor();
    expect(errors).toEqual([]);
});
