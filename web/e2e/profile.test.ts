import type { BrowserContext } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";

import { openApp, openSite, type Site, type } from "./browser";
import { button, cell, endRun, firstRun, goHome, nextPage, pastResult, toRanked } from "./steps";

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

test("the portrait opens the profile, and the goal picked there is kept and shown where it counts", async () => {
    const { page, errors } = await openApp(site, context);
    await firstRun(page, 12);
    await endRun(page);
    await pastResult(page, "Done");

    await page.getByRole("button", { name: /^Profile/ }).click();
    await page.getByText("88 to go").waitFor();
    expect(await page.locator('nav [aria-current="page"]').count()).toBe(0);
    await page.getByRole("button", { name: /^Goal 100/ }).click();
    await button(page, "Change your goal").click();
    await page.getByText("Type how many digits you want to recite.").waitFor();
    await page.keyboard.type("7");
    await page.getByText("You've already done 12").waitFor();
    await page.keyboard.type("50");
    await page.keyboard.press("Enter");
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await page.getByText("738 to go").waitFor();

    // The way there has a stop every few digits, and Back closes what one of them says before it leaves the page.
    await page.getByRole("button", { name: "20 digits, next" }).click();
    await page.getByText("8 more than your best run").waitFor();
    await page.keyboard.press("Escape");
    await page.getByText("8 more than your best run").waitFor({ state: "detached" });
    await page.getByRole("button", { name: "10 digits, reached" }).waitFor();

    await button(page, "Learn").click();
    await page.getByRole("button", { name: "Chunk 8, locked, your goal" }).waitFor();
    await page.reload();
    await page.getByRole("button", { name: /^Profile/ }).click();
    expect(await page.locator('[data-stat="goal"]').textContent()).toBe("750");

    // Back leads to the tab it was opened from.
    await page.keyboard.press("Escape");
    await button(page, "Ranked").click();
    await page.getByRole("button", { name: /^Free practice/ }).click();
    await page.getByRole("radio", { name: "Your goal 750" }).click();
    await button(page, "Start").click();
    expect(await cell(page, "to go").textContent()).toBe("750");
    expect(errors).toEqual([]);
});

test("the run that reaches the goal ends at its flag, where the next one can be set", async () => {
    const { page, errors } = await openApp(site, context);
    await goHome(page);
    await page.getByRole("button", { name: /^Profile/ }).click();
    await page.getByRole("button", { name: /^Goal 100/ }).click();
    await button(page, "Change your goal").click();
    await page.getByText("Type how many digits you want to recite.").waitFor();
    await page.keyboard.type("5");
    await page.keyboard.press("Enter");
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await page.getByText("5 to go").waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^Goal 5/ }).waitFor();
    await page.keyboard.press("Escape");

    await toRanked(page);
    await button(page, "Start a run").click();
    await button(page, "Start").click();
    await page.getByLabel("3 of 3 lives left").waitFor();
    await type(page, 1, 8);
    await endRun(page);
    await nextPage(page);
    await page.getByRole("heading", { name: "You reached your goal!" }).waitFor();
    await button(page, "Next goal: 100").click();
    await page.getByRole("heading", { name: "92 to your goal" }).waitFor();
    expect(errors).toEqual([]);
});

test("the level road goes back to the profile, one screen at a time", async () => {
    const { page, errors } = await openApp(site, context);
    await goHome(page);
    await page.getByRole("button", { name: /^Profile, level 1/ }).click();
    await page.getByRole("button", { name: /^Level 1/ }).click();
    await page.getByRole("heading", { name: "Level 1" }).waitFor();
    await page.getByText("400 XP to go").waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^Goal/ }).waitFor();
    await page.keyboard.press("Escape");
    await button(page, "Today").and(page.locator('[aria-current="page"]')).waitFor();
    expect(errors).toEqual([]);
});
