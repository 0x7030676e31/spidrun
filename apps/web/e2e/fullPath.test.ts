import type { BrowserContext, Page } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";

import { miss, openApp, openSite, type Site, stats, type } from "./browser";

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

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const TWELVE = { streak: "1", coins: "0", best: "12", level: "1", today: "12" };

async function firstRun(page: Page, digits: number): Promise<void> {
    await button(page, "Start from the beginning").click();
    await page.getByLabel("3 of 3 lives left").waitFor();
    await type(page, 1, digits);
}

async function endRun(page: Page): Promise<void> {
    await page.keyboard.press("Escape");
    await button(page, "End run").click();
}

test("a first visit: type, finish, and the same numbers on every screen and after a reload", async () => {
    const { page, errors } = await openApp(site, context);
    await firstRun(page, 12);
    await endRun(page);

    await page.getByRole("heading", { name: "New best!" }).waitFor();
    expect((await stats(page)).reached).toBe("12");
    await button(page, "Done").click();
    expect(await stats(page)).toEqual(TWELVE);

    await page.reload();
    await button(page, "Start a run").waitFor();
    expect(await stats(page)).toEqual(TWELVE);
    expect(errors).toEqual([]);
});

test("three slips end a run, and a tap hurries its result", async () => {
    const { page, errors } = await openApp(site, context);
    await firstRun(page, 5);

    for (let slip = 0; slip < 3; slip++) {
        await miss(page, 6);
        await page.waitForTimeout(340);
    }

    await page.locator('[data-stat="reached"]').waitFor();
    await page.locator('[data-stat="reached"]').click();
    await button(page, "Play again").click({ timeout: 600 });
    await page.getByLabel("3 of 3 lives left").waitFor();
    await page.keyboard.press("Escape");
    await button(page, "Start a run").waitFor();
    expect((await stats(page)).best).toBe("5");
    expect(errors).toEqual([]);
});

describe("closing the app", () => {
    test("mid-run keeps the digits, shows the result once and says nothing about time", async () => {
        const first = await openApp(site, context);
        await firstRun(first.page, 30);
        await first.page.waitForTimeout(150);
        await first.page.close();

        const { page } = await openApp(site, context);
        await page.getByRole("heading", { name: "New best!" }).waitFor();
        expect((await stats(page)).reached).toBe("30");
        expect(await page.getByText("digits/s").count()).toBe(0);

        await page.reload();
        await button(page, "Start a run").waitFor();
        expect((await stats(page)).best).toBe("30");
    });

    test.each([0, 100, 400, 700, 1500, 3000])(
        "%d ms after the last slip loses and repeats nothing",
        async (ms) => {
            const first = await openApp(site, context);
            await firstRun(first.page, 12);

            for (let slip = 0; slip < 3; slip++) {
                await miss(first.page, 13);
                await first.page.waitForTimeout(slip < 2 ? 340 : ms);
            }

            await first.page.close();

            const { page } = await openApp(site, context);
            await page.locator("[data-stat]").first().waitFor();

            if (await page.locator('[data-stat="reached"]').isVisible()) {
                await page.locator('[data-stat="reached"]').click();
                await button(page, "Done").click();
            }

            expect(await stats(page)).toEqual(TWELVE);
        },
    );
});

test("a second tab leaves the first one's run alone and hears when it is done", async () => {
    const first = await openApp(site, context);
    await firstRun(first.page, 15);
    const second = await openApp(site, context);
    await button(second.page, "Start from the beginning").waitFor();

    await first.page.bringToFront();
    await endRun(first.page);
    await first.page.locator('[data-stat="reached"]').waitFor();
    await second.page.reload();
    await button(second.page, "Start a run").waitFor();
    expect((await stats(second.page)).best).toBe("15");

    await first.page.locator('[data-stat="reached"]').click();
    await button(first.page, "Play again").click();
    await first.page.getByLabel("3 of 3 lives left").waitFor();
    await type(first.page, 1, 20);
    await endRun(first.page);
    await first.page.locator('[data-stat="reached"]').waitFor();
    await expect.poll(async () => (await stats(second.page)).best).toBe("20");
    expect([...first.errors, ...second.errors]).toEqual([]);
});

test("what the old app kept is cleared, and its player still skips the website's welcome", async () => {
    await context.addInitScript(() => {
        if (!localStorage.getItem("seeded")) {
            localStorage.setItem("seeded", "1");
            localStorage.setItem("spidrun:visited", "1");
            localStorage.setItem("spidrun:snapshot", '{"best":1842}');
        }
    });
    const { page } = await openApp(site, context);
    await button(page, "Start from the beginning").waitFor();

    expect(await page.evaluate(() => Object.keys(localStorage).sort())).toEqual([
        "seeded",
        "spidrun:visited",
    ]);
});

test("every screen fits small and large windows", async () => {
    const { page } = await openApp(site, context);
    const sizes = [
        [320, 568],
        [360, 740],
        [412, 860],
        [768, 1024],
        [1280, 800],
        [740, 360],
    ] as const;
    const check = async (name: string): Promise<void> => {
        for (const [width, height] of sizes) {
            await page.setViewportSize({ width, height });
            await page.waitForTimeout(60);
            const outside = await page.evaluate(() =>
                [...document.querySelectorAll("button, h1, output, [data-stat]")]
                    .map((el) => ({ text: el.textContent, box: el.getBoundingClientRect() }))
                    .filter(
                        ({ box }) =>
                            box.left < -1 ||
                            box.top < -1 ||
                            box.right > innerWidth + 1 ||
                            box.bottom > innerHeight + 1,
                    )
                    .map(({ text }) => text),
            );

            expect(outside, `${name} at ${width}×${height}`).toEqual([]);
            expect(
                await page.evaluate(() => document.documentElement.scrollHeight - innerHeight),
                `${name} scrolls at ${width}×${height}`,
            ).toBeLessThanOrEqual(0);
        }
    };

    await page.waitForTimeout(1600);
    await check("hello");
    await page.setViewportSize({ width: 412, height: 860 });
    await firstRun(page, 25);
    await check("run");
    await endRun(page);
    await page.locator('[data-stat="reached"]').click();
    await page.waitForTimeout(400);
    await check("result");
    await button(page, "Done").click();
    await page.waitForTimeout(300);
    await check("ranked");
});
