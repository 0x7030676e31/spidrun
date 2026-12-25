import { addDays, type Entry, freezeItem, type Run } from "@spidrun/core";
import type { BrowserContext, Page } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";

import { openApp, openSite, type Site, stats, type } from "./browser";
import { button, endRun, firstRun, nextPage, pastResult, showKnown } from "./steps";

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

/** Without a run the app greets a new player again. */
async function playOnce(page: Page): Promise<void> {
    await firstRun(page, 12);
    await endRun(page);
    await pastResult(page, "Done");
}

/** Puts something in the device's record as if it had happened, then opens the app again. */
async function put(page: Page, store: "entries" | "runs", items: readonly object[]): Promise<void> {
    await page.evaluate(
        async ([store, all]) => {
            const [{ name = "" } = {}] = await indexedDB.databases();
            const db = await new Promise<IDBDatabase>((resolve, reject) => {
                const request = indexedDB.open(name);
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });
            const tx = db.transaction(store, "readwrite");

            for (const one of all) {
                tx.objectStore(store).put(one);
            }

            await new Promise((resolve) => {
                tx.oncomplete = resolve;
            });
            db.close();
        },
        [store, items] as const,
    );
    await page.reload();
    await page.locator("main").waitFor();
}

/** Takes everything of one kind out of the device's record. */
async function clear(page: Page, store: "runs"): Promise<void> {
    await page.evaluate(async (store) => {
        const [{ name = "" } = {}] = await indexedDB.databases();
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
            const request = indexedDB.open(name);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        const tx = db.transaction(store, "readwrite");
        tx.objectStore(store).clear();
        await new Promise((resolve) => {
            tx.oncomplete = resolve;
        });
        db.close();
    }, store);
}

const earn = (page: Page, entries: readonly Entry[]): Promise<void> => put(page, "entries", entries);

const today = (page: Page): Promise<string> =>
    page.evaluate(() => {
        const now = new Date();
        const two = (n: number) => String(n).padStart(2, "0");

        return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
    });

const quests = async (page: Page, ...items: string[]): Promise<Entry> => ({
    id: `quests:${await today(page)}`,
    kind: "claim",
    coins: 0,
    items,
});

const chests = (...tiers: string[]): Entry => ({
    id: "earned",
    kind: "claim",
    coins: 0,
    items: tiers.map((tier) => `chest:${tier}`),
});

const coins = async (page: Page): Promise<number> =>
    Number((await stats(page)).coins?.replaceAll(",", "") ?? Number.NaN);

/** The number counts up, so it takes a moment to get there. */
const coinsReach = (page: Page, least: number): Promise<unknown> =>
    page.waitForFunction(
        (n) => Number(document.querySelector('[data-stat="coins"]')?.textContent?.replaceAll(",", "")) >= n,
        least,
    );

async function toInventory(page: Page): Promise<void> {
    await page.getByRole("button", { name: /^Profile/ }).click();
    await page.getByRole("button", { name: /^Inventory/ }).click();
    await page.getByRole("heading", { name: "Inventory" }).waitFor();
}

test("a quest finished by a run is claimed on its result, once", async () => {
    const { page, errors } = await openApp(site, context);
    await playOnce(page);
    await earn(page, [await quests(page, "digits:20", "run:100", "row:200")]);

    await button(page, "Ranked").click();
    await button(page, "Start a run").click();
    await button(page, "Start").click();
    await page.getByLabel("3 of 3 lives left").waitFor();
    await page.keyboard.type("141592653589");
    await endRun(page);

    const claim = button(page, "Claim 25 decimals");

    while (!(await page.getByText("Quest done!").isVisible())) {
        await page.mouse.click(5, 5);
        await page.locator("[data-actions][data-ready] > button").first().click();
        await page.waitForTimeout(500);
    }

    await claim.click();
    await claim.waitFor({ state: "detached" });
    await button(page, "Done").click();
    await coinsReach(page, 25);

    await page.reload();
    await button(page, "Today").waitFor();
    expect(await coins(page)).toBe(25);
    expect(await claim.count()).toBe(0);
    expect(errors).toEqual([]);
});

test("quests from the days before are claimed together, and the player stays on the page", async () => {
    const { page, errors } = await openApp(site, context);
    await playOnce(page);
    const yesterday = addDays(await today(page), -1);
    const run: Run = {
        id: "yesterday",
        mode: "ranked",
        day: yesterday,
        at: Date.now() - 86_400_000,
        from: 1,
        to: 200,
        ms: 60_000,
        slips: [],
        splits: [],
        goal: null,
        earned: [[1, 200]],
        clean: [[1, 200]],
        aided: [],
        bonus: [],
        learned: [],
        checkpoints: [],
        xp: 0,
        coins: 0,
    };
    await put(page, "runs", [run]);
    await earn(page, [
        { ...(await quests(page, "run:100", "row:200", "digits:20")), id: `quests:${yesterday}` },
    ]);

    await page.getByText("Finished earlier").waitFor();
    await button(page, "Claim").first().click();
    await page.getByText("Finished earlier").waitFor({ state: "detached" });
    await page.waitForTimeout(600);
    expect(await page.getByRole("heading", { name: "Quests" }).isVisible()).toBe(true);
    expect(await page.getByRole("dialog").count()).toBe(0);

    const line = page.getByRole("status").filter({ hasText: "Kept in your inventory" });
    const { x, y } = (await line.boundingBox()) ?? { x: 0, y: 0 };
    await page.mouse.move(x + 60, y + 20);
    await page.mouse.down();
    await page.mouse.move(x + 60, y + 90, { steps: 5 });
    await page.mouse.up();
    await line.waitFor({ state: "detached", timeout: 2000 });

    await toInventory(page);
    await page.getByRole("button", { name: /^Open/ }).first().waitFor();
    expect(errors).toEqual([]);
});

test("a quest is swapped for another one, and stays swapped", async () => {
    const { page, errors } = await openApp(site, context);
    await playOnce(page);
    await earn(page, [await quests(page, "digits:400", "run:100", "row:200")]);

    await page.getByRole("button", { name: /^Reach 100 in one run/ }).click();
    await page.getByRole("dialog").getByText("Brings a Plain chest").waitFor();
    await button(page, "Swap for free").click();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await page.getByRole("button", { name: /^Reach 100 in one run/ }).waitFor({ state: "detached" });
    const list = page.locator("section", { has: page.getByRole("heading", { name: "Quests" }) });
    const names = await list.locator("li b:not([role=img] b)").allTextContents();
    expect(names).toHaveLength(3);

    await page.reload();
    await list.waitFor();
    expect(await list.locator("li b:not([role=img] b)").allTextContents()).toEqual(names);
    expect(errors).toEqual([]);
});

test("a chest opens with three taps, and one left half-open waits in the inventory", async () => {
    const { page, errors } = await openApp(site, context);
    await playOnce(page);
    await earn(page, [chests("plain")]);
    await toInventory(page);
    await button(page, "Plain chest").click();
    await button(page, "Tap the chest, 3 left").click();
    await button(page, "Tap the chest, 2 left").waitFor();
    // Lets the tap be saved.
    await page.waitForTimeout(300);

    await page.reload();
    await toInventory(page);
    await page.getByRole("button", { name: /chest, 2 taps left$/ }).click();
    await button(page, "Tap the chest, 2 left").click();
    await button(page, "Tap the chest, 1 left").click();
    await button(page, "Continue").click();
    await page.getByText("Nothing to open right now.").waitFor();
    await coinsReach(page, 15);
    const paid = await coins(page);

    await page.reload();
    await button(page, "Today").waitFor();
    expect(await coins(page)).toBe(paid);
    expect(errors).toEqual([]);
});

test("the inventory opens everything at once but the Crown", async () => {
    const { page, errors } = await openApp(site, context);
    await playOnce(page);
    await earn(page, [chests("plain", "plain", "gold", "crown")]);
    await toInventory(page);
    await button(page, "Open 3").click();
    await page.getByRole("heading", { name: "3 chests opened" }).waitFor();
    await button(page, "Continue").click();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await coinsReach(page, 130);
    expect(await page.getByRole("button", { name: /chest/ }).allTextContents()).toHaveLength(1);
    await button(page, "Crown chest").waitFor();
    expect(errors).toEqual([]);
});

test("a booster is started once, doubles a run and keeps the time that wasn't used", async () => {
    const { page, errors } = await openApp(site, context);
    await playOnce(page);
    await earn(page, [{ id: "open:earned", kind: "claim", coins: 0, items: ["ups:000", "xp15"] }]);
    await toInventory(page);
    await page.getByRole("button", { name: /^Double XP/ }).click();
    await button(page, "Start 15 minutes").click();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await page.getByText("15:00 left").waitFor();
    expect(await page.getByRole("button", { name: /^Double XP/ }).count()).toBe(0);

    await page.reload();
    await button(page, "Ranked").click();
    await button(page, "Start a run").click();
    await button(page, "Start").click();
    await page.getByLabel("3 of 3 lives left").waitFor();
    await page.keyboard.type("1415926535");
    await page.waitForTimeout(1200);
    await endRun(page);
    await nextPage(page);
    await page.getByText("+25 XP, doubled").waitFor();
    await pastResult(page, "Done");
    await toInventory(page);
    await page.getByText(/^14:5\d left$/).waitFor();
    expect(errors).toEqual([]);
});

test("achievements are told after a run, claimed together, and claimed only once", async () => {
    const { page, errors } = await openApp(site, context);
    await firstRun(page, 60);
    await endRun(page);
    await nextPage(page);
    await page.getByRole("heading", { name: "Achievement!" }).waitFor();
    await page.getByText("Without a mistake").waitFor();
    await pastResult(page, "Done");

    await page.getByRole("button", { name: /^Profile/ }).click();
    const before = await coins(page);
    await page.getByRole("button", { name: "Achievements 1 to claim" }).click();
    await page.getByRole("button", { name: "Claim Without a mistake" }).click();
    await page.getByRole("dialog").getByText("+25").waitFor();
    await page.getByRole("dialog").getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Claim Without a mistake" }).waitFor({ state: "detached" });
    await expect.poll(() => coins(page)).toBe(before + 25);

    await page.reload();
    await page.getByRole("button", { name: /^Profile/ }).click();
    await page.getByRole("button", { name: "Achievements", exact: true }).click();
    await page.getByRole("button", { name: "Without a mistake, every step" }).click();
    await page.getByRole("img", { name: "Claimed" }).waitFor();
    expect(errors).toEqual([]);
});

test("something to wear is tried on and bought, stays on, and is still on after a reload", async () => {
    const { page, errors } = await openApp(site, context);
    await playOnce(page);
    await earn(page, [{ id: "earned", kind: "claim", coins: 1000, items: [] }]);
    const before = await coins(page);
    await page.getByRole("button", { name: /^Profile/ }).click();
    await button(page, "Wardrobe and shop").click();

    const tile = (name: RegExp) => page.getByRole("radio", { name });
    const worn = () =>
        page
            .locator("header")
            .getByRole("button", { name: /^Profile/ })
            .locator("svg")
            .first()
            .innerHTML();
    const bare = await worn();

    await tile(/^Wizard hat/).click();
    await page.getByText(/more needed$/).waitFor();
    expect(await page.getByRole("button", { name: /^Buy Wizard hat/ }).count()).toBe(0);
    await button(page, "Save for it").click();
    await page.getByRole("button", { name: /^Saving for Wizard hat, 1,.* 2,500 decimals$/ }).waitFor();

    await tile(/^Cap/).click();
    await page.getByText("Just trying it on").waitFor();
    await page.getByRole("button", { name: /^Buy Cap/ }).click();
    await button(page, "Buy").click();
    // Bought while it was tried on, so it stays on.
    await tile(/^Cap, Rho has it on/).waitFor();
    expect(await worn()).not.toBe(bare);

    await page.getByRole("radio", { name: "The app", exact: true }).click();
    await tile(/^Slate keypad, In use/).waitFor();
    await page.getByRole("radio", { name: "Digits", exact: true }).click();
    await tile(/^Neon digits/).click();
    await page.getByText(/^Reach 200 digits in one run: \d+ of 200$/).waitFor();
    await tile(/^Typewriter digits/).click();
    await page.getByRole("button", { name: /^Buy Typewriter digits/ }).click();
    await button(page, "Buy").click();
    await tile(/^Typewriter digits, In use/).waitFor();

    await page.reload();
    await page.locator("main").waitFor();
    expect(await worn()).not.toBe(bare);
    expect(await coins(page)).toBe(before - 650);
    await page.getByRole("button", { name: /decimals to spend$/ }).click();
    await page.getByRole("button", { name: /^Saving for Wizard hat/ }).waitFor();
    expect(errors).toEqual([]);
});

test("a booster is bought in the inventory, and the next one that day costs more", async () => {
    const { page, errors } = await openApp(site, context);
    await playOnce(page);
    await earn(page, [{ id: "earned", kind: "claim", coins: 250, items: [] }]);
    const before = await coins(page);
    await page.getByRole("button", { name: /^Profile/ }).click();
    await page.getByRole("button", { name: /^Inventory/ }).click();
    await page.getByRole("button", { name: /3 left today/ }).click();
    await button(page, "Buy").click();
    await page
        .getByRole("button", { name: /^Buy Double XP, .* more needed, 300 decimals$/ })
        .getByText(/more needed$/)
        .waitFor();
    await expect.poll(() => coins(page)).toBe(before - 150);
    expect(errors).toEqual([]);
});

test("a chunk that got a better medal has its page, its pay and a way back to the path", async () => {
    const { page, errors } = await openApp(site, context);
    await showKnown(page, 200);
    const day = await today(page);
    // Practice of the first chunk, 100 XP short of Gold.
    const practised: Run = {
        id: "practised",
        mode: "practice",
        day,
        at: Date.now(),
        from: 1,
        to: 100,
        ms: null,
        slips: [],
        splits: [],
        goal: null,
        earned: Array.from({ length: 29 }, () => [1, 100]),
        clean: [],
        aided: [],
        bonus: [],
        learned: [],
        checkpoints: [],
        xp: 0,
        coins: 0,
    };
    await put(page, "runs", [practised]);
    const before = await coins(page);

    await button(page, "Learn").click();
    await page.getByRole("button", { name: "Chunk 1, learned, Silver medal" }).click();
    await page.getByText("100 XP to Gold").waitFor();
    await button(page, "Practice").click();
    await page.locator("[data-pos]").first().waitFor();
    await type(page, 1, 100);

    for (let i = 0; i < 6 && (await page.getByText("A better medal!").count()) === 0; i++) {
        await nextPage(page);
    }

    await page.getByText("+50", { exact: true }).waitFor();
    // Everything on the page shares one middle.
    const middles = await page.getByRole("heading", { name: "A better medal!" }).evaluate((title) =>
        [title, ...document.querySelectorAll("main li")].map((el) => {
            const { left, right } = el.getBoundingClientRect();

            return (left + right) / 2;
        }),
    );
    expect(Math.abs((middles[1] ?? 0) - (middles[0] ?? 0))).toBeLessThan(2);
    await pastResult(page);
    await page.getByRole("button", { name: "Chunk 1, learned, Gold medal" }).waitFor();
    await expect.poll(() => coins(page)).toBeGreaterThanOrEqual(before + 50);

    await page.getByRole("button", { name: /^Profile/ }).click();
    await button(page, "See all").click();
    const gold = page.getByRole("dialog", { name: "Medals" }).getByRole("button", { name: "Gold 1 chunk" });
    const room = page.getByRole("dialog", { name: "Gold medal" });
    await gold.click();
    await room.waitFor();
    await page.keyboard.press("Escape");
    await room.waitFor({ state: "detached" });
    // Only the medal went, not the sheet it was opened from.
    await gold.click();
    await room.getByRole("button", { name: "Gold 1 chunk" }).click();
    await room.getByRole("button", { name: /^Chunk 1 / }).click();
    await page.getByText("7,000 XP to Emerald").waitFor();
    await button(page, "Practice").waitFor();
    expect(errors).toEqual([]);
});

/** A day's goal in Ranked, `back` days before `day`. */
const rankedOn = (day: string, back: number): Run => ({
    id: `day${back}`,
    mode: "ranked",
    day: addDays(day, -back),
    at: Date.now() - back * 86_400_000,
    from: 1,
    to: 30,
    ms: 20_000,
    slips: [],
    splits: [],
    goal: 10,
    earned: [[1, 30]],
    clean: [],
    aided: [],
    bonus: [],
    learned: [],
    checkpoints: [],
    xp: 0,
    coins: 0,
});

test("a missed day takes a freeze, the seventh day pays, and the next freeze is bought behind the flame", async () => {
    const { page, errors } = await openApp(site, context);
    await playOnce(page);
    const day = await today(page);
    // Today's run is taken away again: it has to be the one that makes seven.
    await clear(page, "runs");
    await put(page, "entries", [
        { id: "found", kind: "claim", coins: 1000, items: [freezeItem(addDays(day, -8))] },
    ]);
    await put(
        page,
        "runs",
        [2, 3, 4, 5, 6, 7].map((back) => rankedOn(day, back)),
    );

    await page.getByRole("heading", { name: "A freeze kept your streak" }).waitFor();
    await button(page, "Streak: 6 days, not done today").click();
    await page.getByText("A freeze kept it yesterday.").waitFor();
    await page.getByRole("img", { name: "0 freezes ready" }).waitFor();
    await page.getByText("1 to go", { exact: true }).waitFor();
    await button(page, "Start a run").click();
    await button(page, "Start").click();
    await page.getByLabel("3 of 3 lives left").waitFor();
    await type(page, 1, 20);
    await endRun(page);

    for (let i = 0; i < 4 && (await page.getByText("Headband", { exact: true }).count()) === 0; i++) {
        await nextPage(page);
    }

    await page.getByRole("heading", { name: "7 day streak" }).waitFor();
    await pastResult(page, "Done");

    await button(page, "Streak: 7 days, done today").click();
    await page.getByRole("img", { name: "1 freeze ready" }).waitFor();
    const before = await coins(page);
    await button(page, "Get one 200").click();
    await button(page, "Buy").click();
    await page.getByRole("img", { name: "2 freezes ready" }).waitFor();
    await button(page, "Get one 300").waitFor();
    await expect.poll(() => coins(page)).toBe(before - 200);

    await button(page, "All your days").click();
    await page.getByRole("button", { name: /, streak frozen$/ }).waitFor();
    await page.reload();
    await button(page, "Streak: 7 days, done today").click();
    await page.getByRole("img", { name: "2 freezes ready" }).waitFor();
    expect(errors).toEqual([]);
});

test("a streak that ended is shown once, and one that still runs isn't", async () => {
    const { page, errors } = await openApp(site, context);
    await playOnce(page);
    const day = await today(page);
    await clear(page, "runs");
    await put(
        page,
        "runs",
        [1, 2, 3, 4, 5].map((back) => rankedOn(day, back)),
    );
    await button(page, "Streak: 5 days, not done today").waitFor();
    expect(await page.getByText("Your streak has ended.").count()).toBe(0);

    await clear(page, "runs");
    await put(
        page,
        "runs",
        [3, 4, 5, 6].map((back) => rankedOn(day, back)),
    );
    await page.getByRole("heading", { name: "4 days" }).waitFor();
    await page.getByText("Your streak has ended. It's still your longest.").waitFor();
    await button(page, "Not now").click();
    await button(page, "Ranked").waitFor();

    await page.reload();
    await button(page, "Ranked").waitFor();
    await page.waitForTimeout(600);
    expect(await page.getByText("Your streak has ended.").count()).toBe(0);
    expect(errors).toEqual([]);
});
