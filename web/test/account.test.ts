import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
    createPiDigits,
    type Entry,
    FIRST_WORN,
    ITEMS,
    type ItemId,
    NO_PLANS,
    NO_PREFS,
    nextUp,
    overview,
    type Run,
    type Session,
} from "@spidrun/core";
import { afterEach, describe, expect, test, vi } from "vitest";

import { type Account, type AccountSetup, openAccount } from "../src/account/account";
import type { LiveSessions, News } from "../src/account/live";
import type { Opening, Store } from "../src/account/store";

const DIGITS = "14159265358979323846264338327950288419716939937510";
const PI = createPiDigits(DIGITS);
const DAY = "2026-12-22";
const NOON = new Date(2026, 11, 22, 12).getTime();

/** A store that outlives the accounts opened on it, as the device's does. */
function memory(): Store & { full: boolean; saves: number } {
    const runs = new Map<string, Run>();
    const drafts = new Map<string, Session>();
    let plans = NO_PLANS;
    let prefs = NO_PREFS;
    const entries = new Map<string, Entry>();
    let openings: readonly Opening[] = [];

    return {
        full: false,
        saves: 0,
        load: async () => ({
            runs: [...runs.values()],
            drafts: [...drafts.values()],
            plans,
            prefs,
            entries: [...entries.values()],
            openings: [...openings],
        }),
        async addEntries(more) {
            return more.map((entry) => {
                entries.set(entry.id, entries.get(entry.id) ?? entry);

                return entries.get(entry.id) ?? entry;
            });
        },
        async addOne(make) {
            const entry = make([...entries.values()]);

            if (!entry || entries.has(entry.id)) {
                return null;
            }

            entries.set(entry.id, entry);

            return entry;
        },
        async keepOpenings(next) {
            openings = next;
        },
        unsentEntries: async () => [],
        async saveDraft(session) {
            drafts.set(session.id, session);
        },
        async dropDraft(id) {
            drafts.delete(id);
        },
        async saveRun(run) {
            if (this.full) {
                throw new Error("no space left");
            }

            this.saves++;
            runs.set(run.id, run);
            drafts.delete(run.id);
        },
        async changePlans(make) {
            if (this.full) {
                throw new Error("no space left");
            }

            plans = make(plans);

            return plans;
        },
        async changePrefs(make) {
            if (this.full) {
                throw new Error("no space left");
            }

            prefs = make(prefs);

            return prefs;
        },
        join: async () => {},
        forget: async () => {},
        unsent: async () => [],
        mark: async () => null,
        confirm: async () => {},
    };
}

/** The other tabs of the browser, with the sessions they are typing in. */
function tabs(held: string[] = []): LiveSessions & { told: News[]; arrive: (news: News) => void } {
    let heard: (news: News) => void = () => {};

    return {
        told: [],
        hold: () => () => {},
        held: async () => new Set(held),
        tell(news) {
            this.told.push(news);
        },
        listen(hear) {
            heard = hear;
        },
        arrive: (news) => heard(news),
    };
}

let ids = 0;

async function open(
    store: Store,
    live: LiveSessions = tabs(),
): Promise<Account & { wait: (ms: number) => void }> {
    let now = NOON;
    const account = await openAccount({
        store,
        live,
        pi: PI,
        now: () => now,
        id: () => `s${ids++}`,
        random: () => 0,
        day: () => DAY,
    });

    return Object.assign(account, {
        wait: (ms: number) => {
            now += ms;
        },
    });
}

const settle = () => new Promise((done) => setTimeout(done, 0));

async function typed(account: Awaited<ReturnType<typeof open>>, digits: number): Promise<void> {
    account.begin({ mode: "ranked" });

    for (const digit of DIGITS.slice(0, digits)) {
        account.type(Number(digit));
        account.wait(200);
    }

    await settle();
}

describe("finishing a run", () => {
    test("every screen reads the numbers the result ends on, and so does the next start", async () => {
        const store = memory();
        const account = await open(store);
        await typed(account, 12);
        await account.end();

        const outcome = account.outcome();
        expect(outcome?.run?.to).toBe(12);
        expect(outcome?.before.best.ranked).toBe(0);
        expect(outcome?.after).toEqual(account.overview());
        expect(account.overview()).toMatchObject({
            best: { ranked: 12 },
            streak: 1,
            today: { goal: 10, best: 12, done: true },
        });
        expect((await open(store)).overview()).toEqual(account.overview());
    });

    test("it is saved before the result shows", async () => {
        const store = memory();
        const account = await open(store);
        await typed(account, 3);
        const done = account.end();

        expect(account.outcome()).toBeNull();
        await done;
        expect(store.saves).toBe(1);
        expect(account.outcome()).not.toBeNull();
    });

    test("the third slip ends it", async () => {
        const account = await open(memory());
        await typed(account, 4);

        for (let slip = 0; slip < 3; slip++) {
            expect(account.outcome()).toBeNull();
            account.type(0);
            account.wait(400);
        }

        await settle();
        expect(account.outcome()?.run).toMatchObject({ to: 4, slips: [5, 5, 5] });
        expect(account.type(5)).toBe("ignored");
    });

    test("ending it twice saves it once", async () => {
        const store = memory();
        const account = await open(store);
        await typed(account, 5);
        await Promise.all([account.end(), account.end()]);

        expect(store.saves).toBe(1);
        expect(account.overview().best.ranked).toBe(5);
    });

    test("leaving before the first digit leaves nothing behind", async () => {
        const store = memory();
        const account = await open(store);
        account.begin({ mode: "ranked" });
        await account.end();

        expect(account.session()).toBeNull();
        expect(account.outcome()).toBeNull();
        expect(await store.load()).toEqual({
            runs: [],
            drafts: [],
            entries: [],
            openings: [],
            plans: NO_PLANS,
            prefs: NO_PREFS,
        });
    });

    test("three slips on the first digit show a result with nothing to save", async () => {
        const store = memory();
        const account = await open(store);
        account.begin({ mode: "ranked" });

        for (let slip = 0; slip < 3; slip++) {
            account.type(0);
            account.wait(400);
        }

        await settle();
        expect(account.outcome()).toMatchObject({ run: null, session: { reached: 0 } });
        expect(await store.load()).toEqual({
            runs: [],
            drafts: [],
            entries: [],
            openings: [],
            plans: NO_PLANS,
            prefs: NO_PREFS,
        });
    });
});

describe("closing the app", () => {
    test("mid-run, the digits typed so far count once, without a time", async () => {
        const store = memory();
        await typed(await open(store), 11);

        const next = await open(store);
        expect(next.outcome()?.run).toMatchObject({ to: 11, ms: null });
        expect(next.overview().best.ranked).toBe(11);

        const later = await open(store);
        expect(later.outcome()).toBeNull();
        expect(later.overview()).toEqual(next.overview());
    });

    test("on the result, nothing is lost or paid again", async () => {
        const store = memory();
        const account = await open(store);
        await typed(account, 11);
        await account.end();
        const next = await open(store);

        expect(next.outcome()).toBeNull();
        expect(next.overview()).toEqual(account.overview());
    });

    test("a run still being typed in another tab is left alone", async () => {
        const store = memory();
        const first = await open(store);
        await typed(first, 7);
        const second = await open(store, tabs([first.session()?.id ?? ""]));

        expect(second.outcome()).toBeNull();
        expect(second.overview().best.ranked).toBe(0);
        await first.end();
        expect((await store.load()).runs).toHaveLength(1);
    });
});

describe("a run from another tab or device", () => {
    const other: Run = {
        id: "other",
        mode: "ranked",
        day: DAY,
        at: NOON,
        from: 1,
        to: 40,
        ms: 9000,
        slips: [],
        splits: [],
        goal: 10,
        xp: 5000,
        coins: 40,
        earned: [[1, 40]],
        clean: [[1, 40]],
        aided: [],
        bonus: [],
        learned: [],
        checkpoints: [],
    };

    test("joins the totals without touching the result being shown", async () => {
        const live = tabs();
        const account = await open(memory(), live);
        await typed(account, 12);
        await account.end();
        const shown = structuredClone(account.outcome());
        live.arrive({ runs: [other] });

        expect(account.outcome()).toEqual(shown);
        expect(account.overview().best.ranked).toBe(40);
        live.arrive({ runs: [other] });
        expect(account.overview().coins).toBe(0);
    });

    test("celebrates nothing by itself", async () => {
        const live = tabs();
        const account = await open(memory(), live);
        live.arrive({ runs: [other] });

        expect(account.outcome()).toBeNull();
        expect(account.overview().streak).toBe(1);
    });

    test("other tabs hear of every run saved here", async () => {
        const live = tabs();
        const account = await open(memory(), live);
        await typed(account, 6);
        await account.end();

        expect(live.told).toMatchObject([{ entries: [{ id: `quests:${DAY}` }] }, { runs: [{ to: 6 }] }]);
    });
});

describe("lessons", () => {
    /** Types what is asked for until `stages` of them are done. */
    async function learn(account: Awaited<ReturnType<typeof open>>, stages: number): Promise<void> {
        account.begin({ mode: "learn", chunk: 1, section: 0 });

        for (let done = 0; done < stages && account.session()?.endedAt === null; done++) {
            account.hide();
            account.wait(1000);
            const { from = 0, to = 0 } = account.session() ?? {};

            for (const digit of DIGITS.slice(from - 1, to ?? 0)) {
                account.type(Number(digit));
                account.wait(200);
            }

            if (done < stages - 1) {
                account.carryOn();
                account.wait(1000);
            }
        }

        await settle();
    }

    test("a finished section counts and pays its bonus, and the next one is up", async () => {
        const account = await open(memory());
        await learn(account, 9);

        expect(account.outcome()?.run).toMatchObject({ mode: "learn", bonus: [[1, 25]], xp: 12_000 });
        expect(nextUp(account.overview().learning, account.plans())).toEqual({
            kind: "lesson",
            chunk: 1,
            section: 1,
        });
    });

    test("leaving between two stages keeps the finished ones", async () => {
        const account = await open(memory());
        await learn(account, 2);
        await account.end();

        expect(account.outcome()?.run?.earned).toEqual([
            [1, 5],
            [6, 10],
        ]);
    });

    test("so does the app being closed", async () => {
        const store = memory();
        await learn(await open(store), 2);

        expect((await open(store)).overview().learning.clean).toHaveLength(2);
    });

    test("leaving before anything counted shows no result", async () => {
        const store = memory();
        const account = await open(store);
        account.begin({ mode: "learn", chunk: 1, section: 0 });
        account.hide();
        await settle();
        await account.end();

        expect(account.outcome()).toBeNull();
        expect(account.session()).toBeNull();
        expect(await store.load()).toMatchObject({ runs: [], drafts: [] });
    });

    test("Peek in Practice leaves the group out", async () => {
        const account = await open(memory());
        account.begin({ mode: "practice", chunk: 1 });
        account.peek();

        for (const digit of DIGITS.slice(0, 12)) {
            account.type(Number(digit));
            account.wait(200);
        }

        await account.end();
        expect(account.outcome()?.run?.earned).toEqual([[6, 12]]);
    });
});

describe("groups", () => {
    const halves = [
        [25, 25],
        [25, 25],
    ];

    test("new ones are kept and reach the other tabs", async () => {
        const store = memory();
        const live = tabs();
        const account = await open(store, live);
        await account.regroup(1, halves);

        expect(account.plans()).toEqual({ 1: halves });
        expect(live.told).toEqual([{ plans: { ...NO_PLANS, plans: { 1: halves } } }]);
        expect((await open(store)).plans()).toEqual({ 1: halves });
    });

    test("they change nothing when the device can't keep them", async () => {
        const store = memory();
        const account = await open(store);
        store.full = true;

        await expect(account.regroup(1, halves)).rejects.toThrow();
        expect(account.plans()).toEqual({});
    });

    test("the player's pick ends a clash with another device", async () => {
        const account = await open(memory());
        account.receive({ plans: { plans: { 1: halves }, known: { 1: [[100]] }, clashes: { 1: [[100]] } } });
        expect(account.clashes()).toEqual({ 1: [[100]] });
        await account.regroup(1, [[100]]);

        expect(account.clashes()).toEqual({});
        expect(account.plans()).toEqual({ 1: [[100]] });
    });

    test("those from another tab are used here", async () => {
        const live = tabs();
        const account = await open(memory(), live);
        live.arrive({ plans: { ...NO_PLANS, plans: { 1: halves } } });
        account.begin({ mode: "learn", chunk: 1, section: 1 });

        expect(account.session()?.groups).toEqual([
            [51, 75],
            [76, 100],
        ]);
    });
});

test("a run the device has no room for still counts here and can be saved again", async () => {
    const store = memory();
    const account = await open(store);
    await typed(account, 12);
    store.full = true;
    await account.end();

    expect(account.unsaved()).toBe(true);
    expect(account.outcome()?.after.best.ranked).toBe(12);
    expect(account.overview().best.ranked).toBe(12);

    store.full = false;
    await account.saveAgain();
    expect(account.unsaved()).toBe(false);
    expect((await open(store)).overview()).toEqual(account.overview());
});

test("the day moving on changes today and keeps the rest", async () => {
    const store = memory();
    let day = DAY;
    const account = await openAccount({
        store,
        live: tabs(),
        pi: PI,
        now: () => NOON,
        id: () => "x",
        random: () => 0,
        day: () => day,
    });
    account.begin({ mode: "ranked" });

    for (const digit of DIGITS.slice(0, 10)) {
        account.type(Number(digit));
    }

    await account.end();
    day = "2026-12-23";
    account.checkDay();

    expect(account.overview().today).toEqual({
        day,
        goal: 10,
        best: 0,
        digits: 0,
        reached: false,
        lesson: false,
        done: false,
    });
    expect(account.overview().streak).toBe(1);
    const { runs, entries } = await store.load();
    expect(overview(runs, day, entries)).toEqual(account.overview());
});

describe("time running out in No Mercy", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    async function three(store: Store) {
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
        const account = await open(store);
        account.begin({ mode: "mercy" });

        for (const digit of [1, 4, 1]) {
            account.type(digit);
            account.wait(200);
        }

        return account;
    }

    test("ends it without a key, once, at the moment it was empty", async () => {
        const store = memory();
        const account = await three(store);
        account.wait(9000);
        await vi.advanceTimersByTimeAsync(9200);
        expect(account.outcome()).toBeNull();

        // Hours later: the phone was asleep.
        account.wait(3 * 3_600_000);
        await vi.advanceTimersByTimeAsync(10_000);

        const { run } = account.outcome() ?? {};
        expect(run).toMatchObject({ mode: "mercy", to: 3 });
        expect(run?.ms).toBeGreaterThan(10_300);
        expect(run?.ms).toBeLessThan(10_410);
        expect(store.saves).toBe(1);
        expect(account.overview().best).toEqual({ ranked: 0, mercy: 3 });
    });

    test("ends it at a key that comes too late", async () => {
        const store = memory();
        const account = await three(store);
        account.wait(20_000);

        expect(account.type(5)).toBe("ignored");
        await vi.advanceTimersByTimeAsync(60_000);
        expect(account.outcome()?.run).toMatchObject({ to: 3 });
        expect(store.saves).toBe(1);
    });

    test("leaving after it ran out counts the time until then", async () => {
        const account = await three(memory());
        account.wait(60_000);
        await account.end();

        expect(account.outcome()?.run?.ms).toBeLessThan(10_410);
    });
});

/** Every mode has to finish through the account, or the screens drift apart again. */
test("only the account finishes sessions and saves runs", () => {
    const root = join(import.meta.dirname, "../src");
    // The dev tools write whole made-up records, never a session.
    const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter(
        (file) => /\.tsx?$/.test(file) && !file.startsWith("dev/"),
    );
    const saving = files.filter((file) =>
        /finishSession|saveRun|saveDraft|closeInterrupted/.test(readFileSync(join(root, file), "utf8")),
    );

    expect(saving.sort()).toEqual(["account/account.ts", "account/store.ts"]);
});

describe("the player's own goal and color", () => {
    test("they are kept, and reach the other tabs", async () => {
        const store = memory();
        const live = tabs();
        const account = await open(store, live);
        await account.prefer({ goal: 700 });
        await account.prefer({ color: "rose" });

        expect(account.prefs()).toEqual({ goal: 700, flags: [], color: "rose", worn: FIRST_WORN });
        expect(live.told).toHaveLength(2);
        expect((await open(store)).prefs()).toEqual({
            goal: 700,
            flags: [],
            color: "rose",
            worn: FIRST_WORN,
        });
    });

    test("they show at once, also when the device can't keep them", async () => {
        vi.spyOn(console, "warn").mockImplementation(() => {});
        const store = memory();
        const account = await open(store);
        store.full = true;
        const kept = account.prefer({ goal: 700 });

        expect(account.prefs().goal).toBe(700);
        await kept;
        expect((await open(store)).prefs().goal).toBeNull();
    });
});

const EMPTY: Run = {
    id: "",
    mode: "ranked",
    day: DAY,
    at: 0,
    from: 1,
    to: 1,
    ms: null,
    slips: [],
    splits: [],
    goal: null,
    earned: [],
    clean: [],
    aided: [],
    bonus: [],
    learned: [],
    checkpoints: [],
    xp: 0,
    coins: 0,
};

describe("quests and chests", () => {
    const away = async (): Promise<Entry | null> => {
        throw new Error("no connection");
    };

    /** A first day with enough typed for the second quest. */
    async function busy(post?: AccountSetup["post"], store = memory()) {
        const account = await openAccount({
            store,
            live: tabs(),
            pi: PI,
            now: () => NOON,
            id: () => `s${ids++}`,
            random: () => 0.99,
            day: () => DAY,
            post,
        });

        for (let i = 0; i < 5; i++) {
            account.begin({ mode: "ranked" });

            for (const digit of DIGITS.slice(0, 45)) {
                account.type(Number(digit));
            }

            await account.end();
            account.close();
        }

        return { account, store };
    }

    test("a claimed chest waits, and opening it pays once", async () => {
        const { account, store } = await busy();
        const [learn, digits] = account.overview().quests.today;
        expect(learn?.done).toBe(false);
        await account.claim(account.overview().quests.today);

        const [chest] = account.overview().chests;
        const { coins } = account.overview();
        expect(account.overview().chests).toEqual([{ id: digits?.id, tier: "plain" }]);

        if (!chest) {
            throw new Error("no chest");
        }

        const { roll, reply } = account.openChest(chest);
        account.tapped(chest, 1);
        expect(await reply).toBe("done");
        account.tapped(chest, 2);
        expect(account.overview()).toMatchObject({ coins, chests: [chest] });

        // Closed halfway and opened again: the same chest with the same things in it.
        const { account: later } = await busyAgain(store);
        expect(later.openings()).toEqual([{ id: chest.id, taps: 2 }]);
        expect(later.openChest(chest).roll).toEqual(roll);
        later.tapped(chest, 3);
        expect(later.overview()).toMatchObject({ coins: coins + roll.coins, chests: [] });
        expect(later.openings()).toEqual([]);
    });

    async function busyAgain(store: Store) {
        return { account: await open(store) };
    }

    test("without a connection a chest stays shut, and a fixed reward is claimed all the same", async () => {
        const { account } = await busy(away);
        await account.claim(account.overview().quests.today);
        const { chests, coins } = account.overview();
        const [chest] = chests;

        if (!chest) {
            throw new Error("no chest");
        }

        expect(await account.openChest(chest).reply).toBe("away");
        expect(await account.openAll([chest])).toEqual({ opened: [], reply: "away" });
        expect(account.overview()).toMatchObject({ chests, coins });
    });

    test("achievements pay once for each step, also without a connection", async () => {
        const { account } = await busy(away);
        const { achievements, coins } = account.overview();

        // 45 in a row and 225 in all are both short of their first step.
        expect(await account.collect(achievements)).toEqual([]);

        account.begin({ mode: "ranked" });

        for (const digit of DIGITS) {
            account.type(Number(digit));
        }

        // All the digits there are, so it ends by itself.
        await vi.waitFor(() => expect(account.outcome()).not.toBeNull());
        const reached = await account.collect(account.overview().achievements);
        expect(reached.map(({ id }) => id)).toEqual(["feat:digits:250", "feat:day:250", "feat:row:50"]);
        expect(account.overview().coins - coins).toBe(75);
        expect(await account.collect(account.overview().achievements)).toEqual([]);
        expect(await account.collect(achievements)).toEqual([]);
    });

    test("a swap is free once, then costs, and never more than there is", async () => {
        const store = memory();
        const span: [number, number] = [1, 1700];
        await store.saveRun({
            ...EMPTY,
            id: "old",
            mode: "place",
            day: "2026-12-20",
            to: 1700,
            earned: [span],
            clean: [span],
            learned: Array.from({ length: 17 }, (_, i) => i + 1),
            checkpoints: [0],
        });
        const { account } = await busy(undefined, store);
        const quest = () => {
            const [first] = account.overview().quests.today;

            if (!first) {
                throw new Error("no quest");
            }

            return first;
        };
        const free = account.swapFor(quest());
        expect(free?.cost).toBe(0);
        expect(free && (await account.swap(quest(), free))).toBe("done");
        expect(quest()).toMatchObject({ kind: free?.kind, now: 0 });

        const paid = account.swapFor(quest());
        expect(paid?.cost).toBe(10);
        expect(account.overview().coins).toBeLessThan(10);
        expect(paid && (await account.swap(quest(), paid))).toBe("gone");
    });

    const gift = (coins: number, ...items: string[]) =>
        ({ id: `gift:${coins}`, kind: "claim", coins, items }) as const;

    test("something to wear is paid for once and not put on by itself", async () => {
        const store = memory();
        await store.addEntries([gift(1000)]);
        const { account } = await busy(undefined, store);
        const { coins } = account.overview();

        expect(await account.buy("wizard")).toBe("gone");
        expect(await account.buy("crown")).toBe("gone");
        expect(await account.buy("cap")).toBe("done");
        expect(await account.buy("cap")).toBe("gone");
        expect(account.overview().coins).toBe(coins - 150);
        expect(account.worn()).toEqual(FIRST_WORN);

        await account.prefer({ worn: { ...account.worn(), head: "cap" } });
        expect((await open(store)).worn()).toEqual({ ...FIRST_WORN, head: "cap" });
    });

    test("two tabs that haven't heard of each other can't spend the same coins", async () => {
        const store = memory();
        await store.addEntries([gift(200)]);
        const [here, there] = [await open(store), await open(store)];

        expect(await here.buy("cap")).toBe("done");
        expect(await there.buy("bow")).toBe("gone");
        expect(there.overview().coins).toBe(50);
    });

    test("freezes cost more the more there are, up to three", async () => {
        const store = memory();
        await store.addEntries([gift(550)]);
        const { account } = await busy(undefined, store);
        const { coins } = account.overview();

        expect(await account.buyFreeze()).toBe("done");
        expect(await account.buyFreeze()).toBe("done");
        expect(account.overview()).toMatchObject({ freezes: 2, coins: coins - 300 });
        expect(await account.buyFreeze()).toBe("gone");

        await store.addEntries([{ ...gift(900), id: "more" }]);
        const { account: later } = await busyAgain(store);
        expect(await later.buyFreeze()).toBe("done");
        expect(await later.buyFreeze()).toBe("gone");
        expect(later.overview()).toMatchObject({ freezes: 3, coins: coins - 600 + 900 });
    });

    test("the seventh day in a row puts the new headband on", async () => {
        const store = memory();
        const { account: first } = await busy(undefined, memory());
        const [run] = first.everything().runs;

        for (let day = 16; run && day < 22; day++) {
            await store.saveRun({ ...run, id: `day${day}`, day: `2026-12-${day}` });
        }

        const account = await open(store);
        await account.prefer({ worn: { ...FIRST_WORN, neck: "bow" } });
        account.begin({ mode: "ranked" });

        for (const digit of DIGITS.slice(0, 30)) {
            account.type(Number(digit));
        }

        await account.end();
        expect(account.overview()).toMatchObject({ streak: 7, freezes: 1 });
        expect(account.prefs().worn).toEqual({ ...FIRST_WORN, neck: "bow", band: "band-red-hot" });
        expect((await open(store)).worn().band).toBe("band-red-hot");
    });

    test("without a connection nothing is bought", async () => {
        const store = memory();
        await store.addEntries([gift(1000)]);
        const { account } = await busy(away, store);
        const { coins } = account.overview();

        expect(await account.buy("cap")).toBe("away");
        expect(account.overview()).toMatchObject({ coins, owned: new Set(["band-green", "keys-slate"]) });
    });

    test("what isn't the player's isn't worn, whatever was picked", async () => {
        const { account } = await busy();
        await account.prefer({ worn: { ...FIRST_WORN, eyes: "shades" } });

        expect(account.worn()).toEqual(FIRST_WORN);
    });

    test("a chest never holds what is there already, also when it isn't open yet", async () => {
        const LEFT = ["wear:keys-gold", "wear:keys-ocean"];
        const store = memory();
        await store.addEntries([
            gift(1, "chest:crown", "chest:crown", "chest:crown"),
            gift(2, ...ITEMS.map(({ id }) => `wear:${id}`).filter((item) => !LEFT.includes(item))),
        ]);
        const account = await openAccount({
            store,
            live: tabs(),
            pi: PI,
            now: () => NOON,
            id: () => "s",
            // Always something to wear, as long as there is any.
            random: () => 0.95,
            day: () => DAY,
        });
        const held: ItemId[] = [];

        for (const chest of account.overview().chests) {
            const { roll, reply } = account.openChest(chest);
            account.tapped(chest, 1);
            await reply;
            held.push(...roll.extras.flatMap((extra) => (extra.kind === "wear" ? extra.item : [])));
        }

        expect([...held].sort()).toEqual(["keys-gold", "keys-ocean"]);
    });

    test("the quests of a day are written down with its first run", async () => {
        const { store } = await busy();

        expect((await store.load()).entries.map(({ id }) => id)).toEqual([`quests:${DAY}`]);
    });
});
