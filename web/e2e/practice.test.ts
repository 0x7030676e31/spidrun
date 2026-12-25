import type { BrowserContext, Page } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";

import { miss, openApp, openSite, type Site, stats, type } from "./browser";
import { answerPrompt, button, cell, pastResult, promptAt, showKnown } from "./steps";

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
    test("Enter goes on from a result without motion too", async () => {
        const { page, errors } = await openApp(site, context);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await toPractice(page, 130);
        await page.getByRole("button", { name: /^Free practice/ }).click();
        await button(page, "Start").click();
        await button(page, "Peek at this group").waitFor();
        await type(page, 1, 12);
        await page.keyboard.press("Escape");
        await page.getByRole("dialog").getByRole("button", { name: "Leave" }).click();

        const next = page.locator("[data-actions] > button").first();
        await next.waitFor();
        await expect.poll(() => next.evaluate((el) => el === document.activeElement)).toBe(true);
        expect(errors).toEqual([]);
    });

    test("starts and stops where it was told, and forgets it afterwards", async () => {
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
        expect(await cell(page, "past goal").textContent()).toBe("+4");
        await page.keyboard.press("Escape");
        await page.getByRole("dialog").getByRole("button", { name: "Leave" }).click();

        await page.getByRole("heading", { name: /reached!$/ }).waitFor();
        await page.getByText("From 41 to 50. 4 past your goal.").waitFor();
        expect((await stats(page)).reached).toBe("10");
        await pastResult(page, "Done");

        await page.reload();
        await button(page, "Ranked").click();
        await door.click();
        await expect.poll(() => radio(page, /^The beginning/).getAttribute("aria-checked")).toBe("true");
        await expect.poll(() => radio(page, /^No goal/).getAttribute("aria-checked")).toBe("true");
        await radio(page, /^A digit to reach/).click();
        await page.keyboard.type("50");
        await button(page, "Set").click();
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

describe("complete the sequence", () => {
    test("asks inside the part that was picked, says how many were right and goes on", async () => {
        const { page, errors } = await openApp(site, context);
        await toPractice(page, 130);
        const door = page.getByRole("button", { name: /^Complete the sequence/ });
        await door.click();
        await radio(page, /^What you've learned/)
            .getByText("1–100")
            .waitFor();

        await radio(page, /^Another part/).click();
        await page.keyboard.type("200");
        await page.keyboard.press("Enter");
        await page.getByText("At least 210, so there are ten to ask for.").waitFor();
        await page.keyboard.type("209");
        await page.getByText("Has to be 210 or more").waitFor();
        await page.keyboard.press("Backspace");
        await page.keyboard.press("Backspace");
        await page.keyboard.type("60");
        await page.keyboard.press("Enter");
        await radio(page, /^Another part/)
            .getByText("201–260")
            .waitFor();
        await radio(page, /^5$/).click();
        await page.getByRole("dialog").waitFor({ state: "detached" });
        await button(page, "Start").click();

        for (let i = 0; i < 5; i++) {
            const from = await answerPrompt(page, i === 1);
            expect(from).toBeGreaterThan(200);
            expect(from).toBeLessThanOrEqual(251);
        }

        await page.getByRole("heading", { name: "4 of 5 first try" }).waitFor();
        await page.getByText("The other one will come up more often.").waitFor();
        expect((await stats(page)).reached).toBe("50");
        await pastResult(page, "Keep going");
        expect(await promptAt(page)).toBeGreaterThan(200);
        await page.keyboard.press("Escape");

        await page.reload();
        await button(page, "Ranked").click();
        await door.click();
        await expect.poll(() => radio(page, /^10$/).getAttribute("aria-checked")).toBe("true");
        expect(await radio(page, /^Another part/).getAttribute("aria-checked")).toBe("false");
        expect(errors).toEqual([]);
    });
});

describe("review", () => {
    test("a chunk and three short ones, then the mistakes once more", async () => {
        const { page, errors } = await openApp(site, context);
        await toPractice(page, 230);
        const door = page.getByRole("button", { name: /^Review/ });
        await door.getByText("Nothing is due today").waitFor();
        await door.click();
        await page.getByRole("button", { name: /^Chunk 1 .*Change$/ }).click();
        await page.getByRole("button", { name: /^Chunk 2/ }).click();
        await page.getByRole("dialog").waitFor({ state: "detached" });
        await page.getByText("From chunk 1", { exact: true }).waitFor();
        await button(page, "Start").click();

        await page.getByRole("heading", { name: "Chunk 2" }).waitFor();
        await type(page, 101, 141);
        await miss(page, 142);
        await page.waitForTimeout(340);
        await type(page, 142, 200);
        await page.waitForTimeout(480);

        for (let i = 0; i < 3; i++) {
            expect(await answerPrompt(page)).toBeLessThanOrEqual(91);
        }

        await page.getByRole("heading", { name: "Review done!" }).waitFor();
        await page.getByText("1 mistake. Chunk 2 comes back tomorrow.").waitFor();
        await pastResult(page, "Practice the mistakes");
        expect(await answerPrompt(page)).toBe(138);
        await page.getByRole("heading", { name: "Got them all!" }).waitFor();
        await pastResult(page, "Done");
        await door.waitFor();
        expect(errors).toEqual([]);
    });

    test("a Peek counts as help, and leaving keeps what was typed", async () => {
        const { page } = await openApp(site, context);
        await toPractice(page, 130);
        await page.getByRole("button", { name: /^Review/ }).click();
        await page.getByText("From the same chunk").waitFor();
        await button(page, "Start").click();
        await page.getByRole("heading", { name: "Chunk 1" }).waitFor();
        await type(page, 1, 5);
        await button(page, "Peek at this group").click();
        await page.locator('[data-look="peeked"]').first().waitFor();
        await type(page, 6, 12);
        await page.keyboard.press("Escape");
        await page.getByRole("dialog").getByRole("button", { name: "Leave" }).click();
        await page.getByRole("heading", { name: "digits" }).waitFor();
        expect((await stats(page)).reached).toBe("12");
        await pastResult(page);
        await page.getByRole("button", { name: /^Review/ }).click();
        await page.getByText("You peeked at digit 6").waitFor();
    });
});
