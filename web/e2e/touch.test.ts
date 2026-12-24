import type { BrowserContext, Locator, Page } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";

import { openApp, openSite, type Site } from "./browser";
import { endRun, firstRun, pastResult } from "./steps";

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

    // The first move is already a scroll. Smaller ones are held back by the browser for longer than the button waits.
    for (let step = 1; step <= 6; step++) {
        await send("touchMove", y - 30 * step);
    }

    await send("touchEnd", 0);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => (window as unknown as { seen: { pressed: number } }).seen.pressed)).toBe(
        0,
    );
});

test("a tap that slides a little counts once, and one that slides off doesn't", async () => {
    const { page, errors } = await openApp(site, context);
    await page.waitForTimeout(1600);
    const touch = await context.newCDPSession(page);

    const slide = async (name: string, across: number, down: number): Promise<void> => {
        const box = await button(page, name).boundingBox();
        const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
        const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;

        await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });

        for (let step = 1; step <= 4; step++) {
            const at = { x: x + (across * step) / 4, y: y + (down * step) / 4 };
            await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at] });
        }

        await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await page.waitForTimeout(400);
    };

    await slide("Start from the beginning", 0, -160);
    await button(page, "Start from the beginning").waitFor();
    await slide("Start from the beginning", 40, 4);
    await page.getByRole("progressbar").waitFor();
    await page.keyboard.press("Escape");

    await page.evaluate(() => {
        const seen = { clicks: 0 };
        document.addEventListener("click", () => seen.clicks++, true);
        Object.assign(window, { seen });
    });
    await button(page, "Learn").tap();
    await slide("Ranked", 24, 0);
    await button(page, "Start a run").waitFor();
    expect(await page.evaluate(() => (window as unknown as { seen: { clicks: number } }).seen.clicks)).toBe(
        2,
    );
    expect(await page.locator("[data-pressed]").count()).toBe(0);
    expect(errors).toEqual([]);
});

test("a row held for long and then let go is pressed once", async () => {
    const { page, errors } = await openApp(site, context);
    await firstRun(page, 5);
    await endRun(page);
    await pastResult(page, "Done");
    await page.getByRole("button", { name: /^Profile/ }).tap();
    await button(page, "Settings").tap();
    const row = page.getByRole("switch", { name: /^Show the time/ });
    const before = await row.getAttribute("aria-checked");
    await page.waitForTimeout(500);

    const box = await row.boundingBox();
    const at = { x: (box?.x ?? 0) + 60, y: (box?.y ?? 0) + 25 };
    const touch = await context.newCDPSession(page);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
    await page.waitForTimeout(900);
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(400);
    expect(await row.getAttribute("aria-checked")).not.toBe(before);
    expect(errors).toEqual([]);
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

test("the page still answers after many sheets", async () => {
    const { page, errors } = await openApp(site, context);
    await firstRun(page, 5);
    await endRun(page);
    await pastResult(page, "Done");

    // Without what `openModal` does afterwards, one round in twenty left a screen or the page of a tab inert.
    // It takes the right time between the steps, so that is random.
    const dead = await page.evaluate(async (rounds) => {
        const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
        const find = (name: RegExp) =>
            [...document.querySelectorAll("button")].find((el) =>
                name.test(el.ariaLabel ?? el.textContent ?? ""),
            );
        const back = () =>
            window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", cancelable: true }));

        const press = async (name: RegExp): Promise<void> => {
            while (!find(name)) {
                await wait(10);
            }

            find(name)?.click();
        };

        const lookAndClose = async (): Promise<void> => {
            await wait(20 + 300 * Math.random());
            back();
            await wait(180 + 120 * Math.random());
        };

        /** Something inert can't be focused. */
        const isDead = (name: RegExp): boolean => {
            const button = find(name);
            button?.focus();

            return document.activeElement !== button;
        };

        for (let round = 1; round <= rounds; round++) {
            await press(/^Learn$/);
            await wait(300);
            await press(/^Jump to other digits/);
            await lookAndClose();
            await press(/^Ranked$/);
            await wait(300);

            if (isDead(/^Start a run/)) {
                return `tab, round ${round}`;
            }

            await press(/^Look up digits/);
            await wait(50 + 40 * Math.random());
            // As a finger does in the middle of the change.
            document.elementFromPoint(200, 300);
            await press(/^How digits are grouped/);
            await lookAndClose();
            back();
            await wait(40);
            document.elementFromPoint(200, 300);
            await wait(260);

            if (isDead(/^Start a run/)) {
                return `screen, round ${round}`;
            }
        }

        return null;
    }, 40);

    expect(dead).toBeNull();
    expect(errors).toEqual([]);
}, 120_000);
