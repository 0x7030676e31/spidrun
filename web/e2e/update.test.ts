import type { BrowserContext, Page } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";

import { openApp, openSite, type Site } from "./browser";
import { button, endRun, firstRun, pastResult } from "./steps";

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

const says = (body: string) => context.route("**/version.json", (route) => route.fulfill({ body }));
const notice = (page: Page) => page.getByRole("dialog", { name: "Update required" });

test("a version that is too old says so at every start, and updating loads the page again", async () => {
    await says(JSON.stringify({ version: "99.0.0", minimum: "99.0.0" }));
    const { page, errors } = await openApp(site, context);
    await notice(page).waitFor();
    await button(page, "Not now").click();
    await notice(page).waitFor({ state: "detached" });

    await page.reload();
    await notice(page).waitFor();
    await Promise.all([page.waitForEvent("load"), button(page, "Update").click()]);
    await notice(page).waitFor();
    expect(errors).toEqual([]);
});

test("the notice waits until a run and its result are over", async () => {
    let answer = (): void => {};
    const asked = new Promise<void>((resolve) => {
        answer = resolve;
    });
    await context.route("**/version.json", async (route) => {
        await asked;
        await route.fulfill({ body: JSON.stringify({ version: "99.0.0", minimum: "99.0.0" }) });
    });
    const { page, errors } = await openApp(site, context);
    await firstRun(page, 12);
    const answered = page.waitForResponse("**/version.json");
    answer();
    await answered;
    await page.waitForTimeout(200);
    expect(await notice(page).count()).toBe(0);

    await endRun(page);
    await pastResult(page, "Done");
    await notice(page).waitFor();
    expect(errors).toEqual([]);
});

test("the newest version, and a site that can't be read, say nothing", async () => {
    for (const body of [JSON.stringify({ version: "99.0.0", minimum: "0.0.1" }), "<!doctype html>"]) {
        await says(body);
        const { page, errors } = await openApp(site, context);
        await page.waitForTimeout(400);
        expect(await page.getByRole("dialog").count()).toBe(0);
        expect(errors).toEqual([]);
        await page.close();
    }
});
