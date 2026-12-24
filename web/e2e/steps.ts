import type { Page } from "playwright-core";

import { miss, type } from "./browser";

export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Past the greeting: a lesson nothing was typed in is left without a question. */
export async function goHome(page: Page): Promise<void> {
    await button(page, "Start from the beginning").click();
    await page.getByRole("progressbar").waitFor();
    await page.keyboard.press("Escape");
    await button(page, "Ranked").waitFor();
}

export async function toRanked(page: Page): Promise<void> {
    await button(page, "Ranked").click();
    await button(page, "Start a run").waitFor();
}

export async function firstRun(page: Page, digits: number): Promise<void> {
    await goHome(page);
    await toRanked(page);
    await button(page, "Start a run").click();
    await button(page, "Start").click();
    await page.getByLabel("3 of 3 lives left").waitFor();
    await type(page, 1, digits);
}

export async function endRun(page: Page): Promise<void> {
    await page.keyboard.press("Escape");
    await button(page, "End run").click();
}

/** The number under the header of a run that has these words below it. */
export const cell = (page: Page, words: string) =>
    page.getByRole("paragraph").filter({ hasText: words }).locator("b");

/** Lets the page of a result finish at once, presses its main button and waits until it has gone. */
export async function nextPage(page: Page): Promise<void> {
    const foot = await page.waitForSelector("[data-actions]", { state: "attached" });
    // Hurries what can be hurried and never presses anything.
    await page.mouse.click(5, 5);
    await page.locator("[data-actions][data-ready] > button").first().click();
    await page.waitForFunction((el) => !el.isConnected || !el.hasAttribute("data-ready"), foot);
}

/** Goes through the pages of a result and presses `last` on its final one. "Continue" is on every page. */
export async function pastResult(page: Page, last = "Continue"): Promise<void> {
    const foot = page.locator("[data-actions]");
    await foot.waitFor({ state: "attached" });

    while ((await foot.count()) > 0) {
        if (last !== "Continue" && (await foot.getByText(last, { exact: true }).count()) > 0) {
            await page.mouse.click(5, 5);
            await button(page, last).click();
            return;
        }

        await nextPage(page);
    }

    if (last !== "Continue") {
        throw new Error(`the result never offered "${last}"`);
    }
}

/** Ends "Show what you know" where it is. */
export async function stopShowing(page: Page): Promise<void> {
    await button(page, "Leave").click();
    await button(page, "That's all I know").click();
}

/** Shows `digits` from the first one, which is the quickest honest way to a path with something on it. */
export async function showKnown(page: Page, digits: number): Promise<void> {
    await button(page, "I already know some").click();
    await button(page, "Start").click();
    await page.getByLabel("3 of 3 lives left").waitFor();
    await type(page, 1, digits);
    await stopShowing(page);
    await pastResult(page, "See your path");
    await button(page, "Jump to other digits").waitFor();
}

/** Types whatever the lesson asks for until it is over. */
export async function finishLesson(page: Page): Promise<void> {
    const lesson = page.getByRole("progressbar");

    for (let stage = 0; stage < 60; stage++) {
        const asked = await page.evaluate(() =>
            [...document.querySelectorAll<HTMLElement>('[data-look="slot"], [data-look="shown"]')].map((el) =>
                Number(el.dataset.pos),
            ),
        );

        if (asked.length > 0) {
            await type(page, Math.min(...asked), Math.max(...asked));
        }

        await page.waitForTimeout(500);

        if (!(await lesson.isVisible())) {
            return;
        }

        if (await button(page, "Continue").isVisible()) {
            await button(page, "Continue").click();
        }
    }

    throw new Error("the lesson never ended");
}

/** Where the ten digits being asked for start. */
export async function promptAt(page: Page): Promise<number> {
    await page.getByRole("heading", { name: "What comes next?" }).waitFor();

    return Number(await page.locator('[data-look="slot"]').first().getAttribute("data-pos"));
}

/** Types the ten digits being asked for, with a wrong key first when `slip`, and waits until they have gone. */
export async function answerPrompt(page: Page, slip = false): Promise<number> {
    const from = await promptAt(page);

    if (slip) {
        await miss(page, from);
        await page.waitForTimeout(340);
    }

    await type(page, from, from + 9);
    await page.waitForTimeout(480);

    return from;
}
