import type { BrowserContext, Page } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";

import { DIGITS, miss, openApp, openSite, type Site, stats, type } from "./browser";
import {
    answerPrompt,
    button,
    endRun,
    finishLesson,
    firstRun,
    goHome,
    nextPage,
    pastResult,
    showKnown,
    stopShowing,
    toRanked,
} from "./steps";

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

const TWELVE = { streak: "1", coins: "0", best: "12", level: "1", today: "12" };

test("a first visit: type, finish, and the same numbers on every screen and after a reload", async () => {
    const { page, errors } = await openApp(site, context);
    await firstRun(page, 12);
    await endRun(page);

    await page.getByRole("heading", { name: "New best!" }).waitFor();
    expect((await stats(page)).reached).toBe("12");
    await pastResult(page, "Done");
    await expect.poll(() => stats(page)).toEqual(TWELVE);

    await page.reload();
    await toRanked(page);
    expect(await stats(page)).toEqual(TWELVE);
    expect(errors).toEqual([]);
});

test("everything a run came to has a page, once and in order", async () => {
    const { page, errors } = await openApp(site, context);
    await firstRun(page, 420);
    await endRun(page);
    await page.getByRole("heading", { name: "New best!" }).waitFor();
    await nextPage(page);
    await page.getByRole("heading", { name: /^\d achievements!$/ }).waitFor();
    await nextPage(page);

    // The level changes on its own, without anything to hurry it.
    await page.getByRole("heading", { name: "Level 1", exact: true }).waitFor();
    await page.getByRole("heading", { name: "Level 2", exact: true }).waitFor();
    await page.getByText(/^\d+ to level 3$/).waitFor();
    await nextPage(page);

    // Typed without a slip, and still nothing on the path is learned by it.
    await page.getByRole("heading", { name: "1 day streak" }).waitFor();
    await pastResult(page, "Play again");
    await page.getByLabel("3 of 3 lives left").waitFor();
    await type(page, 1, 20);
    await endRun(page);

    // The day was done already, so what can follow is on the page before.
    await nextPage(page);
    await page.getByRole("heading", { name: "Level 2", exact: true }).waitFor();
    await pastResult(page, "Done");
    await button(page, "Start a run").waitFor();
    expect(await stats(page)).toMatchObject({ level: "2", streak: "1", best: "420" });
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
    await page.locator("[data-actions][data-ready]").waitFor({ timeout: 600 });
    await pastResult(page, "Play again");
    await page.getByLabel("3 of 3 lives left").waitFor();
    await page.keyboard.press("Escape");
    await button(page, "Start a run").waitFor();
    expect((await stats(page)).best).toBe("5");
    expect(errors).toEqual([]);
});

describe("No Mercy", () => {
    const start = async (page: Page): Promise<void> => {
        await goHome(page);
        await toRanked(page);
        await button(page, "Start a run").click();
        await page.getByRole("radio", { name: "No Mercy" }).click();
        await button(page, "Bring it on").click();
        await page.locator("[data-caret]").waitFor();
    };

    test("one slip ends it, the trophy shows it, and it is not picked again", async () => {
        const { page, errors } = await openApp(site, context);
        await start(page);
        await type(page, 1, 14);
        await miss(page, 15);
        await page.getByRole("heading", { name: "New best!" }).waitFor();
        await pastResult(page, "Done");
        await button(page, "Start a run").waitFor();
        expect(await stats(page)).toMatchObject({ best: "14", streak: "1" });

        await page.reload();
        await toRanked(page);
        await button(page, "Start a run").click();
        await button(page, "Start").waitFor();
        await page.getByText("Your runs will show up here.").waitFor();
        await page.keyboard.press("ArrowRight");
        await button(page, "Bring it on").waitFor();
        await page.getByRole("img", { name: "Last runs: 14" }).waitFor();
        await page.keyboard.press("Escape");
        await button(page, "Start a run").waitFor();
        expect(errors).toEqual([]);
    });

    test("the red goes with it, also when nothing was played", async () => {
        const { page, errors } = await openApp(site, context);
        const isRed = () => page.evaluate(() => document.documentElement.hasAttribute("data-heat"));
        await start(page);
        expect(await isRed()).toBe(true);
        await type(page, 1, 5);
        await miss(page, 6);
        await pastResult(page, "Done");
        await button(page, "Start a run").waitFor();
        await expect.poll(isRed).toBe(false);

        await button(page, "Start a run").click();
        await page.getByRole("radio", { name: "No Mercy" }).click();
        await expect.poll(isRed).toBe(true);
        await page.keyboard.press("Escape");
        await button(page, "Start a run").waitFor();
        await expect.poll(isRed).toBe(false);
        expect(errors).toEqual([]);
    });

    test("time runs out by itself, also while it asks about leaving", async () => {
        const { page, errors } = await openApp(site, context);
        await start(page);
        await type(page, 1, 5);
        await page.keyboard.press("Escape");
        await button(page, "End run").waitFor();
        await page.getByText("Time ran out.").waitFor({ timeout: 13_000 });
        expect((await stats(page)).reached).toBe("5");
        expect(errors).toEqual([]);
    }, 25_000);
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
        await button(page, "Ranked").waitFor();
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
                await pastResult(page, "Done");
            }

            await toRanked(page);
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
    await button(second.page, "Ranked").waitFor();
    expect((await stats(second.page)).best).toBe("15");

    await pastResult(first.page, "Play again");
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
        "spidrun:intros",
        "spidrun:visited",
    ]);
});

describe("learning", () => {
    test("a lesson left halfway keeps what was finished", async () => {
        const { page, errors } = await openApp(site, context);
        await button(page, "Start from the beginning").click();
        await page.getByRole("progressbar").waitFor();
        await type(page, 1, 5);
        await page.waitForTimeout(500);
        await type(page, 1, 5);
        await button(page, "Continue").waitFor();
        await page.keyboard.press("Escape");
        await button(page, "Leave").last().click();
        await button(page, "Learn").click();
        await page.locator('button[data-state="now"]').click();
        await button(page, "Continue section 1").waitFor();

        await page.reload();
        await button(page, "Learn").click();
        await page.locator('button[data-state="now"]').click();
        await button(page, "Continue section 1").waitFor();
        expect(errors).toEqual([]);
    });

    test("the last section, a perfect pass that slips, and one that learns the chunk", async () => {
        const { page, errors } = await openApp(site, context);
        await showKnown(page, 175);
        await page.getByText("1 of 10 chunks learned").waitFor();
        await page.locator('button[data-state="now"]').click();
        await button(page, "Continue section 4").click();
        await page.getByRole("progressbar").waitFor();
        await finishLesson(page);

        await pastResult(page, "Try it now");
        await page.getByText("of 100").waitFor();
        await type(page, 101, 140);
        await miss(page, 141);
        await page.getByRole("heading", { name: "40 of 100" }).waitFor();
        await page.getByText("Digit 141 is").waitFor();
        await pastResult(page, "Try again");
        await page.getByText("of 100, best 40").waitFor();
        await type(page, 101, 200);
        await page.getByRole("heading", { name: "Chunk 2 learned!" }).waitFor();
        await page.mouse.click(5, 5);
        await button(page, "Open the chest").click();

        for (const left of [3, 2, 1]) {
            await button(page, `Tap the chest, ${left} left`).click();
        }

        // What follows the chest comes by itself.
        await page.getByRole("dialog").getByRole("button", { name: "Continue" }).click();
        await page.getByRole("heading", { name: "Chunk 2 learned!" }).waitFor({ state: "detached" });
        await pastResult(page);
        await page.getByText("2 of 10 chunks learned").waitFor();

        await page.reload();
        await button(page, "Learn").click();
        await page.getByText("2 of 10 chunks learned").waitFor();
        expect(errors).toEqual([]);
    });

    test("practice closed halfway shows what was typed", async () => {
        const first = await openApp(site, context);
        await showKnown(first.page, 100);
        await first.page.close();

        const { page, errors } = await openApp(site, context);
        await button(page, "Learn").click();
        await page.locator('button[data-state="done"]').first().click();
        await button(page, "Practice").click();
        await button(page, "Peek at this group").waitFor();
        await type(page, 1, 30);
        await page.waitForTimeout(150);
        await page.reload();

        await page.getByRole("heading", { name: "Good start" }).waitFor();
        await page.getByText("30 digits of chunk 1.").waitFor();
        await pastResult(page);
        await button(page, "Learn").waitFor();
        expect(errors).toEqual([]);
    });

    test("groups are checked, saved and kept", async () => {
        const { page, errors } = await openApp(site, context);
        await goHome(page);
        await button(page, "Learn").click();
        const edit = async (): Promise<void> => {
            const bubble = button(page, "Edit groups");

            if (!(await bubble.isVisible())) {
                await page.locator('button[data-state="now"]').click();
            }

            await bubble.click();
        };
        const box = page.getByLabel("Groups", { exact: true });
        const mine = `${DIGITS.slice(0, 10)} ${DIGITS.slice(10, 50)}\n${DIGITS.slice(50, 100)}`;

        await edit();
        await box.fill(mine.replace("1", "2"));
        await page.getByText("Digit 1 should be 1.").waitFor();
        await button(page, "Cancel").click();
        await button(page, "Discard").click();
        await box.waitFor({ state: "detached" });

        await edit();
        await box.fill(mine);
        await page.getByText("2 sections, 3 groups").waitFor();
        await button(page, "Save").click();
        await box.waitFor({ state: "detached" });

        // Nothing was typed yet, so the app still says hello.
        await page.reload();
        await goHome(page);
        await button(page, "Learn").click();
        await edit();
        expect(await box.inputValue()).toBe(mine);
        expect(errors).toEqual([]);
    });

    test("Peek is in the same corner everywhere", async () => {
        const { page } = await openApp(site, context);
        const corner = async (): Promise<number[]> => {
            const box = await page
                .getByRole("button", { name: /^(Peek at this group|Hide the digits)$/ })
                .boundingBox();

            return box ? [(page.viewportSize()?.width ?? 0) - box.x, box.y] : [];
        };
        await showKnown(page, 100);

        for (const width of [320, 412]) {
            await page.setViewportSize({ width, height: 740 });
            await page.locator('button[data-state="done"]').first().click();
            await button(page, "Practice").click();
            await button(page, "Peek at this group").waitFor();
            await page.waitForTimeout(300);
            expect(await corner()).toEqual([54, 8]);
            await page.keyboard.press("Escape");

            await page.locator('button[data-state="now"]').click();
            await button(page, "Start section 1").click();
            await page.getByRole("progressbar").waitFor();
            await page.waitForTimeout(300);
            expect(await corner()).toEqual([54, 8]);
            await page.keyboard.press("Escape");
        }
    });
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
            const outside = await page.evaluate(() => {
                // What a list scrolls to may be below the window, but never beside it.
                const scrolls = (el: Element | null): boolean =>
                    el !== null &&
                    ((/auto|scroll/.test(getComputedStyle(el).overflowY) &&
                        el.scrollHeight > el.clientHeight) ||
                        scrolls(el.parentElement));

                return [...document.querySelectorAll("button, h1, output, [data-stat]")]
                    .filter((el) => el.closest("dialog:not([open])") === null)
                    .map((el) => ({ el, box: el.getBoundingClientRect() }))
                    .filter(
                        ({ el, box }) =>
                            box.left < -1 ||
                            box.right > innerWidth + 1 ||
                            ((box.top < -1 || box.bottom > innerHeight + 1) && !scrolls(el)),
                    )
                    .map(({ el }) => el.textContent);
            });

            expect(outside, `${name} at ${width}×${height}`).toEqual([]);
            expect(
                await page.evaluate(() => document.documentElement.scrollHeight - innerHeight),
                `${name} scrolls at ${width}×${height}`,
            ).toBeLessThanOrEqual(0);
        }

        await page.setViewportSize({ width: 412, height: 860 });
    };

    await page.waitForTimeout(1600);
    await check("hello");
    await button(page, "I already know some").click();
    await check("before showing");
    await button(page, "Start").click();
    await page.getByLabel("3 of 3 lives left").waitFor();
    await type(page, 1, 175);
    await check("showing");
    await stopShowing(page);
    await page.locator('[data-stat="reached"]').click();
    await page.waitForTimeout(400);
    await check("shown");
    await nextPage(page);
    await page.mouse.click(5, 5);
    await page.waitForTimeout(400);
    await check("level");
    await pastResult(page, "See your path");
    await page.waitForTimeout(1200);
    await check("path");
    await button(page, "Jump to other digits").click();
    await page.waitForTimeout(300);
    await check("jump");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    await page.locator('button[data-state="now"]').click();
    await check("bubble");
    await button(page, "Edit groups").click();
    await page.waitForTimeout(300);
    await check("editor");
    await button(page, "Cancel").click();
    await page.waitForTimeout(300);
    await button(page, "Today").click();
    await page.waitForTimeout(300);
    await check("today");
    await button(page, "Stats").click();
    await page.waitForTimeout(300);
    await check("stats");
    await page.getByRole("button", { name: /^Streak/ }).click();
    await page.waitForTimeout(500);
    await check("streak");
    await page.getByRole("button", { name: /^Profile/ }).click();
    await page.waitForTimeout(500);
    await check("profile");
    await page.getByRole("button", { name: /^Level/ }).click();
    await page.waitForTimeout(400);
    await check("level road");
    await page.keyboard.press("Escape");
    await button(page, "Settings").click();
    await page.waitForTimeout(400);
    await check("settings");
    await page.getByRole("button", { name: /^How it works/ }).click();
    await page.waitForTimeout(400);
    await check("how it works");
    await page.getByRole("button", { name: /^Checkpoints/ }).click();
    await page.waitForTimeout(500);
    await check("slides");
    await button(page, "Close").click();
    await page.getByRole("button", { name: /^Checkpoints/ }).waitFor();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: /^Keyboard/ }).click();
    await page.waitForTimeout(400);
    await page.getByRole("radio", { name: "Large" }).click();
    await check("large keyboard");
    await page.getByRole("radio", { name: "Medium" }).click();
    await page.keyboard.press("Escape");
    await button(page, "Today").click();
    await page.getByRole("button", { name: /^Chunk 2/ }).click();
    await page.getByRole("progressbar").waitFor();
    await check("lesson");
    await finishLesson(page);
    await page.locator("[data-actions]").waitFor({ state: "attached" });

    // Which quests a day brings differs, so a page about them may come first.
    while ((await button(page, "Try it now").count()) === 0) {
        await page.waitForTimeout(700);
        await check("before the offer");
        await nextPage(page);
    }

    await page.waitForTimeout(700);
    await check("offer");
    await button(page, "Try it now").click();
    // Not while the screen is still coming in.
    await page.waitForTimeout(700);
    await type(page, 101, 140);
    await check("pass");
    await miss(page, 141);
    await page.waitForTimeout(700);
    await check("slip");
    await pastResult(page, "Not now");
    await toRanked(page);
    await button(page, "Start a run").click();
    await page.waitForTimeout(300);
    await check("room");
    await page.getByRole("radio", { name: "No Mercy" }).click();
    await page.waitForTimeout(600);
    await check("room, No Mercy");
    await button(page, "Bring it on").click();
    await page.getByRole("heading", { name: "One mistake" }).waitFor({ state: "detached" });
    // Changing the window's size takes longer than No Mercy gives.
    await page.keyboard.press("Escape");
    await button(page, "Start a run").click();
    await page.getByRole("radio", { name: "Ranked" }).click();
    await button(page, "Start").click();
    await page.getByLabel("3 of 3 lives left").waitFor();
    await type(page, 1, 25);
    await check("run");
    await endRun(page);
    await page.locator('[data-stat="reached"]').click();
    await page.waitForTimeout(400);
    await check("result");
    await nextPage(page);
    await nextPage(page);
    await page.getByRole("heading", { name: "1 day streak" }).waitFor();
    await page.mouse.click(5, 5);
    await page.waitForTimeout(400);
    await check("streak");
    await pastResult(page, "Done");
    await page.waitForTimeout(300);
    await check("ranked");
    await page.getByRole("button", { name: /^Look up digits/ }).click();
    await page.waitForTimeout(400);
    await check("digits");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^Review/ }).click();
    await page.waitForTimeout(400);
    await check("review");
    await page.getByRole("button", { name: /^Chunk .*Change$/ }).click();
    await page.waitForTimeout(400);
    await check("choosing a chunk");
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^Complete the sequence/ }).click();
    await page.waitForTimeout(400);
    await check("sequence");
    await button(page, "Start").click();
    await answerPrompt(page);
    await check("sequence, typing");
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").getByRole("button", { name: "Leave" }).click();
    await page.locator('[data-stat="reached"]').click();
    await page.waitForTimeout(400);
    await check("sequence, left early");
    await pastResult(page);
    await page.getByRole("button", { name: /^Free practice/ }).click();
    await page.waitForTimeout(400);
    await check("free practice");
    await page.getByRole("radio", { name: /^A digit to reach/ }).click();
    await page.waitForTimeout(300);
    await page.keyboard.type("20");
    await check("asking for a number");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    await button(page, "Start").click();
    await button(page, "Peek at this group").waitFor();
    await type(page, 1, 12);
    await check("free practice, typing");
    await type(page, 13, 20);
    await page.waitForTimeout(900);
    await check("goal reached");
}, 90_000);
