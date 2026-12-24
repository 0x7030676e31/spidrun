import type { BrowserContext, Page } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";

import { openApp, openSite, type Site, type } from "./browser";
import { button, firstRun, goHome, showKnown, toRanked } from "./steps";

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

/** The texts of everything that starts an animation while `act` runs. */
async function moving(page: Page, act: () => Promise<void>): Promise<string[]> {
    await page.evaluate(() => {
        const seen: string[] = [];
        const note = (el: Element) => seen.push((el.textContent ?? "").trim().slice(0, 40));
        const animate = Element.prototype.animate;
        document.addEventListener(
            "animationstart",
            ({ target }) => target instanceof Element && note(target),
        );

        Element.prototype.animate = function (...how) {
            note(this);

            return animate.apply(this, how);
        };

        Object.assign(window, { seen });
    });
    await act();
    await page.waitForTimeout(500);

    return page.evaluate(() => (window as unknown as { seen: string[] }).seen);
}

test("choosing something doesn't bring the whole page in again", async () => {
    const { page, errors } = await openApp(site, context);
    await showKnown(page, 130);
    await button(page, "Ranked").click();
    await page.getByRole("button", { name: /^Free practice/ }).click();
    await page.waitForTimeout(700);

    const moved = await moving(page, async () => {
        await page.getByRole("radio", { name: /^What you've learned/ }).click();
        await page.waitForTimeout(200);
        await page.getByRole("radio", { name: /^The beginning/ }).click();
    });

    // A sentence that changes may fade in, but no row, section or button.
    expect(moved.filter((text) => /beginning|learned|goal|Start/i.test(text))).toEqual([]);
    expect(errors).toEqual([]);
});

test("the trail over the keys fades where it is after the last digit, and doesn't run over them again", async () => {
    const { page, errors } = await openApp(site, context);
    await button(page, "Start from the beginning").click();
    await page.locator("div:has(> [data-digit]) > svg line").first().waitFor({ state: "attached" });
    await type(page, 1, 4);

    /** What the trail looks like in each frame of its fading. */
    const fading = page.evaluate(
        () =>
            new Promise<string[]>((resolve) => {
                const looks: string[] = [];
                const start = performance.now();

                const look = (now: number): void => {
                    const trail = document.querySelector("div:has(> [data-digit]) > svg[data-going]");

                    if (trail) {
                        looks.push([...trail.querySelectorAll("line")].map((line) => line.outerHTML).join());
                    }

                    if (now - start < 2000) {
                        requestAnimationFrame(look);
                    } else {
                        resolve(looks);
                    }
                };

                requestAnimationFrame(look);
            }),
    );
    await type(page, 5, 5);
    const looks = await fading;
    expect(looks.length).toBeGreaterThan(0);
    expect(new Set(looks).size).toBe(1);
    expect(errors).toEqual([]);
});

test("the greeting plays once, not again on the way back to it", async () => {
    const { page, errors } = await openApp(site, context);
    await button(page, "Start from the beginning").waitFor();
    await page.waitForTimeout(2500);
    await button(page, "I already know some").click();
    await button(page, "Start").waitFor();
    await button(page, "Back").click();

    // Everything is there at once instead of after the digits have been typed.
    await button(page, "Start from the beginning").click({ timeout: 500 });
    expect(errors).toEqual([]);
});

test("what was typed can be looked at again, and the next key goes back", async () => {
    const { page, errors } = await openApp(site, context);
    await firstRun(page, 400);
    const caret = page.locator("[data-caret]");
    const line = async () => (await caret.boundingBox())?.y ?? 0;
    const first = page.getByText("1415926535", { exact: true });
    await page.waitForTimeout(500);
    const resting = await line();
    expect(await first.count()).toBe(0);

    await page.mouse.move(200, 300);
    await page.mouse.wheel(0, -4000);
    await expect.poll(() => first.isVisible()).toBe(true);
    // The first line of pi is the end of it, with no empty space above.
    const top = (await page.locator("[data-scrolls]").boundingBox())?.y ?? 0;
    await expect.poll(async () => ((await first.boundingBox())?.y ?? 0) - top).toBeLessThan(24);
    expect(await line()).toBeGreaterThan(resting + 200);

    await type(page, 401, 401);
    await expect.poll(async () => Math.round(await line())).toBe(Math.round(resting));
    expect(errors).toEqual([]);
});

test("reaching the goal moves nothing at the top of a run", async () => {
    const { page, errors } = await openApp(site, context);
    await firstRun(page, 95);
    const middle = async () => {
        const box = await page.locator("header output b").boundingBox();

        return box ? Math.round(box.x + box.width / 2) : 0;
    };
    const before = await middle();
    await type(page, 96, 105);
    await page.waitForTimeout(900);

    expect(Math.abs((await middle()) - before)).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
});

test("Peek is level with the way out in every mode, and the digits have even margins", async () => {
    const { page, errors } = await openApp(site, context);
    const middleOf = async (name: string) => {
        const box = await button(page, name).boundingBox();

        return { x: Math.round((box?.x ?? 0) + 24), y: Math.round((box?.y ?? 0) + 24) };
    };

    await showKnown(page, 130);
    await button(page, "Chunk 1, learned, Bronze medal").click();
    await button(page, "Practice").click();
    await button(page, "Peek at this group").waitFor();
    await page.waitForTimeout(400);
    const inPractice = await middleOf("Peek at this group");
    expect(inPractice.y).toBe((await middleOf("Leave")).y);

    await type(page, 1, 20);
    const digits = await page.locator("[data-pos='1'], [data-pos='20']").evaluateAll((all) => {
        const [first, last] = all.map((el) => el.getBoundingClientRect());

        return [first?.left ?? 0, innerWidth - (last?.right ?? 0)];
    });
    expect(Math.abs((digits[0] ?? 0) - (digits[1] ?? 99))).toBeLessThanOrEqual(1);

    await page.keyboard.press("Escape");
    await page.getByRole("dialog").getByRole("button").first().waitFor();
    expect(errors).toEqual([]);
});

test("Rho and everything in the top bar can be pressed", async () => {
    const { page, errors } = await openApp(site, context);
    await showKnown(page, 130);
    await button(page, "Talk to Rho").click();
    await button(page, "Continue").waitFor();
    await button(page, "Talk to Rho").click();
    await button(page, "Continue").waitFor({ state: "detached" });

    await page.getByRole("button", { name: /decimals to spend$/ }).click();
    await page.getByRole("heading", { name: "Wardrobe" }).waitFor();
    await button(page, "Back").click();
    await button(page, "Talk to Rho").waitFor();
    await page.getByRole("button", { name: /^Best run/ }).click();
    await button(page, "Start a run").waitFor();
    expect(errors).toEqual([]);
});

test("No Mercy isn't still picked the next time", async () => {
    const { page, errors } = await openApp(site, context);
    await goHome(page);
    await toRanked(page);
    await button(page, "Start a run").click();
    await page.getByRole("radio", { name: /No Mercy/ }).click();
    await button(page, "Back").click();
    await button(page, "Start a run").click();
    await expect
        .poll(() => page.getByRole("radio", { name: /No Mercy/ }).getAttribute("aria-checked"))
        .toBe("false");
    expect(errors).toEqual([]);
});
