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

describe("looking up digits", () => {
    const leaf = (page: Page) => page.getByRole("region", { name: "Digits of pi" });
    const marked = (page: Page) => page.locator('[data-mark="here"]').allTextContents();

    test("opens at the chunk being learned, turns pages and goes to a digit", async () => {
        const { page, errors } = await openApp(site, context);
        await toPractice(page, 130);
        await page.getByRole("button", { name: /^Look up digits/ }).click();
        await page.getByText("Learning now").waitFor();
        await leaf(page).getByText("8214808651").waitFor();

        await button(page, "Next 1,000 digits").click();
        await page.getByText("1,001–2,000").waitFor();
        await expect.poll(() => leaf(page).count()).toBe(1);
        await page.keyboard.press("ArrowLeft");
        expect(await button(page, "Previous 1,000 digits").isDisabled()).toBe(true);

        await page.getByRole("button", { name: /Go to a digit/ }).click();
        await page.keyboard.type("100000");
        await page.keyboard.press("Enter");
        await expect.poll(() => marked(page)).toEqual(["6"]);
        expect(await button(page, "Next 1,000 digits").isDisabled()).toBe(true);
        expect(errors).toEqual([]);
    });

    test("finds digits across groups and lines, in any grouping", async () => {
        const { page } = await openApp(site, context);
        await toPractice(page, 130);
        await page.getByRole("button", { name: /^Look up digits/ }).click();
        const field = page.getByRole("textbox");

        await field.fill("99 99 99");
        await page.getByText("Digit 762").waitFor();
        await page.getByText("The only one").waitFor();
        expect((await marked(page)).join("")).toBe("999999");

        await field.fill("1403");
        await page.getByText("1 of 10").waitFor();
        await field.press("Enter");
        await page.getByText("Digit 9,860").waitFor();
        expect(await marked(page)).toEqual(["1", "403"]);
        await button(page, "How digits are grouped").click();
        await radio(page, /^The way you learn them/).click();
        await page.keyboard.press("Escape");
        await page.getByRole("dialog").waitFor({ state: "detached" });
        expect((await marked(page)).join("")).toBe("1403");

        await field.fill("14031403");
        await page.getByText("Not found").waitFor();
        await page.keyboard.press("Escape");
        await page.getByText("9,001–10,000").waitFor();
        await page.keyboard.press("Escape");
        await button(page, "Start a run").waitFor();
    });
});
