import type { BrowserContext, Locator, Page } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";

import { openApp, openSite, type Site } from "./browser";

let site: Site;
let context: BrowserContext;

beforeAll(async () => {
    site = await openSite();
});

afterAll(() => site.close());

beforeEach(async () => {
    context = await site.browser.newContext({
        viewport: { width: 412, height: 860 },
        hasTouch: true,
        isMobile: true,
    });
});

afterEach(() => context.close());

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Taps as fast as a finger can and says how far down the button's face was seen, in px. */
async function tapped(page: Page, target: Locator, face = ""): Promise<number> {
    await target.evaluate((el, face) => {
        const moving = face ? el.querySelector(face) : el;
        const seen = { depth: 0 };
        const look = (): void => {
            if (moving?.isConnected) {
                seen.depth = Math.max(seen.depth, new DOMMatrix(getComputedStyle(moving).transform).f);
                requestAnimationFrame(look);
            }
        };

        Object.assign(window, { seen });
        look();
    }, face);
    await target.tap();
    await page.waitForTimeout(400);

    return page.evaluate(() => (window as unknown as { seen: { depth: number } }).seen.depth);
}

const ringed = (page: Page): Promise<string | null> =>
    page.evaluate(() => {
        const el = document.activeElement;

        return el && getComputedStyle(el).outlineStyle !== "none" ? el.textContent : null;
    });

test("a tap too quick for the eye still presses the button, also one that opens another screen", async () => {
    const { page, errors } = await openApp(site, context);
    await page.waitForTimeout(1600);
    expect(await tapped(page, button(page, "Start from the beginning"))).toBeGreaterThan(4);
    await page.getByRole("progressbar").waitFor();
    expect(await tapped(page, button(page, "5"))).toBeGreaterThan(4);

    // The 5 was wrong, which is no progress to ask about.
    await page.keyboard.press("Escape");
    await button(page, "Learn").tap();
    expect(await tapped(page, page.locator('button[data-state="now"]'), "span > span")).toBeGreaterThan(4);
    await button(page, "Start section 1").waitFor();
    expect(await page.locator("[data-pressed]").count()).toBe(0);
    expect(errors).toEqual([]);
});

test("a finger that scrolls presses nothing", async () => {
    const { page } = await openApp(site, context);
    await button(page, "Start from the beginning").tap();
    await page.getByRole("progressbar").waitFor();
    await page.keyboard.press("Escape");
    await button(page, "Learn").tap();
    await page.locator('button[data-state="now"]').waitFor();
    await page.waitForTimeout(500);

    const box = await page.locator('button[data-state="now"]').boundingBox();
    const x = (box?.x ?? 0) + 30;
    const y = (box?.y ?? 0) + 30;
    const touch = await context.newCDPSession(page);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", to: number) =>
        touch.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: type === "touchEnd" ? [] : [{ x, y: to }],
        });

    await page.evaluate(() => {
        const seen = { pressed: 0 };
        new MutationObserver(() => {
            seen.pressed += document.querySelectorAll("[data-pressed]").length;
        }).observe(document.body, { subtree: true, attributeFilter: ["data-pressed"] });
        Object.assign(window, { seen });
    });
    await send("touchStart", y);

    for (let step = 1; step <= 8; step++) {
        await send("touchMove", y - 12 * step);
    }

    await send("touchEnd", 0);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => (window as unknown as { seen: { pressed: number } }).seen.pressed)).toBe(
        0,
    );
});

test("focus rings are only for a keyboard", async () => {
    const { page } = await openApp(site, context);
    await button(page, "Start from the beginning").tap();
    await page.getByRole("progressbar").waitFor();
    await page.keyboard.press("Escape");
    await button(page, "Learn").tap();
    await page.keyboard.press("AudioVolumeUp");
    await button(page, "Learn").focus();
    expect(await ringed(page)).toBeNull();

    await page.keyboard.press("Tab");
    expect(await ringed(page)).not.toBeNull();
    await button(page, "Ranked").tap();
    expect(await ringed(page)).toBeNull();
});
