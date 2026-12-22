import type { BrowserContext, Page } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";

import { openApp, openSite, type Site, stats, type } from "./browser";
import { button, showKnown } from "./steps";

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

/** Someone with `digits` learned, on the tab with everything to practice. */
async function toPractice(page: Page, digits: number): Promise<void> {
    await showKnown(page, digits);
    await button(page, "Ranked").click();
}

const radio = (page: Page, name: RegExp) => page.getByRole("radio", { name });

describe("free practice", () => {
    test("starts and stops where it was told, and remembers it", async () => {
        const { page, errors } = await openApp(site, context);
        await toPractice(page, 130);
        const door = page.getByRole("button", { name: /^Free practice/ });
        await door.click();

        await radio(page, /^Another digit/).click();
        // Zeros at the front are nothing, and more than there is isn't taken.
        await page.keyboard.type("0040");
        await page.getByText("You type from digit 41").waitFor();
        await page.keyboard.type("0000");
        await page.getByText("99,999 is the most you can pick").waitFor();
        await page.keyboard.type("0");
        await page.keyboard.press("Backspace");
        await page.keyboard.press("Backspace");
        await page.keyboard.press("Backspace");
        await page.keyboard.press("Enter");
        await expect.poll(() => radio(page, /^Another digit/).textContent()).toContain("40");

        await radio(page, /^A digit to reach/).click();
        await page.keyboard.type("40");
        expect(await button(page, "Set").isDisabled()).toBe(true);
        await page.keyboard.press("Backspace");
        await page.keyboard.type("6");
        await button(page, "Set").click();
        await button(page, "Start").click();

        await button(page, "Peek at this group").waitFor();
        await type(page, 41, 46);
        await page.getByRole("heading", { name: "46 reached!" }).waitFor();
        // Fingers that ran on type nothing while it asks.
        await type(page, 47, 48);
        await button(page, "Keep going").click();
        await type(page, 47, 50);
        await page.getByText("4 past the goal").waitFor();
        await page.keyboard.press("Escape");
        await page.getByRole("dialog").getByRole("button", { name: "Leave" }).click();

        await page.getByRole("heading", { name: "Goal reached!" }).waitFor();
        await page.getByText("From 41 to 50. 4 past your goal.").waitFor();
        expect((await stats(page)).reached).toBe("10");
        await page.locator('[data-stat="reached"]').click();
        await button(page, "Done").click();

        await page.reload();
        await button(page, "Ranked").click();
        await door.click();
        await expect.poll(() => radio(page, /^A digit to reach/).getAttribute("aria-checked")).toBe("true");
        // A start past the goal leaves no goal.
        await radio(page, /^What you've learned/).click();
        await expect.poll(() => radio(page, /^No goal/).getAttribute("aria-checked")).toBe("true");
        expect(errors).toEqual([]);
    });

    test("Back closes what was asked first, then the page", async () => {
        const { page } = await openApp(site, context);
        await toPractice(page, 100);
        await page.getByRole("button", { name: /^Free practice/ }).click();
        await radio(page, /^Another digit/).click();
        await page.getByRole("dialog").waitFor();
        await page.keyboard.press("Escape");
        await page.getByRole("dialog").waitFor({ state: "detached" });
        await page.getByRole("heading", { name: "Free practice" }).waitFor();
        await page.keyboard.press("Escape");
        await button(page, "Start a run").waitFor();
    });
});
