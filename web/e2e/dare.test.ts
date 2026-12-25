import type { BrowserContext, Page } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";

import { openSite, type Site, type } from "./browser";
import { button, endRun, pastResult } from "./steps";

let site: Site;
let context: BrowserContext;
let page: Page;
let errors: string[];

beforeAll(async () => {
    site = await openSite();
});

afterAll(() => site.close());

beforeEach(async () => {
    context = await site.browser.newContext({ viewport: { width: 412, height: 860 } });
    page = await context.newPage();
    errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
});

afterEach(async () => {
    expect(errors).toEqual([]);
    await context.close();
});

const follow = (path: string) => page.goto(new URL(path, site.url).href);
const waiting = () => page.getByRole("button", { name: /^Beat 12/ });

test("a friend's link asks for a run, waits until it is beaten and can be sent back", async () => {
    // A computer without a share menu, so the link is copied.
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.addInitScript(() => Reflect.deleteProperty(Navigator.prototype, "share"));
    await follow("/beat/12?by=Maya");

    await page.getByRole("heading", { name: "@Maya typed 12 digits of pi from memory" }).waitFor();
    expect(new URL(page.url()).pathname).toBe("/");

    // Closing it is no answer. It is still there after the page was loaded again, and doesn't ask again.
    await button(page, "Close").click();
    await waiting().waitFor();
    await page.reload();
    await button(page, "Start from the beginning").waitFor();

    await follow("/beat/12?by=Maya");
    await button(page, "Take it on").click();
    // The first run of its kind is explained, and it is still about the challenge after that.
    await button(page, "Skip").click();
    // By its role, since the slides have a picture of the same lives.
    await page.getByRole("img", { name: "3 of 3 lives left" }).waitFor();
    await type(page, 1, 10);
    await page.getByText("to go").waitFor();
    await endRun(page);
    await page.getByText("2 short of @Maya's 12.").waitFor();
    await pastResult(page, "Try again");

    await page.getByLabel("3 of 3 lives left").waitFor();
    await type(page, 1, 12);
    await page.getByText("a tie").waitFor();
    await type(page, 13, 15);
    await page.getByText("past @Maya").waitFor();
    await endRun(page);
    await page.getByRole("heading", { name: "You won!" }).waitFor();

    await pastResult(page, "Send it back");
    await button(page, "Customize").click();
    await button(page, "Name").click();
    await page.getByLabel("Your name", { exact: true }).fill("@Zoë");
    await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
    await button(page, "Copy the link").click();
    await button(page, "Copied").waitFor();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        "I typed 15 digits of pi from memory. Can you beat it? https://spidrun.com/beat/15?by=Zo%C3%AB",
    );

    // Escape closes the sheet and leaves the result.
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await button(page, "Done").click();
    await page.getByRole("navigation", { name: "Main" }).waitFor();
    await button(page, "Ranked").click();
    await button(page, "Start a run").waitFor();
    expect(await waiting().count()).toBe(0);
});

test("a challenge can be removed, and a broken link only opens the app", async () => {
    await follow("/beat/120/no-mercy");
    await page.getByRole("heading", { name: "A friend typed 120 digits of pi from memory" }).waitFor();
    await page.keyboard.press("Escape");
    await waiting().click();
    await button(page, "Remove it").click();
    await button(page, "Start a run").waitFor();
    expect(await waiting().count()).toBe(0);

    for (const path of ["/beat/100001", "/beat/abc", "/beat/"]) {
        await follow(path);
        await button(page, "Start from the beginning").waitFor();
        expect(new URL(page.url()).pathname, path).toBe("/");
    }
});
