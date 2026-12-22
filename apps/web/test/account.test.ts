import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createPiDigits, overview, type Run, type Session } from "@spidrun/core";
import { describe, expect, test } from "vitest";

import { type Account, openAccount } from "../src/account/account";
import type { LiveSessions } from "../src/account/live";
import type { Store } from "../src/account/store";

const DIGITS = "14159265358979323846264338327950288419716939937510";
const PI = createPiDigits(DIGITS);
const DAY = "2026-12-22";
const NOON = new Date(2026, 11, 22, 12).getTime();

/** A store that outlives the accounts opened on it, as the device's does. */
function memory(): Store & { full: boolean; saves: number } {
    const runs = new Map<string, Run>();
    const drafts = new Map<string, Session>();

    return {
        full: false,
        saves: 0,
        load: async () => ({ runs: [...runs.values()], drafts: [...drafts.values()] }),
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
    };
}

/** The other tabs of the browser, with the sessions they are typing in. */
function tabs(held: string[] = []): LiveSessions & { told: Run[]; arrive: (run: Run) => void } {
    let heard: (run: Run) => void = () => {};

    return {
        told: [],
        hold: () => () => {},
        held: async () => new Set(held),
        tell(run) {
            this.told.push(run);
        },
        listen(hear) {
            heard = hear;
        },
        arrive: (run) => heard(run),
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
    account.begin("ranked");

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
        account.begin("ranked");
        await account.end();

        expect(account.session()).toBeNull();
        expect(account.outcome()).toBeNull();
        expect(await store.load()).toEqual({ runs: [], drafts: [] });
    });

    test("three slips on the first digit show a result with nothing to save", async () => {
        const store = memory();
        const account = await open(store);
        account.begin("ranked");

        for (let slip = 0; slip < 3; slip++) {
            account.type(0);
            account.wait(400);
        }

        await settle();
        expect(account.outcome()).toMatchObject({ run: null, session: { reached: 0 } });
        expect(await store.load()).toEqual({ runs: [], drafts: [] });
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
    };

    test("joins the totals without touching the result being shown", async () => {
        const live = tabs();
        const account = await open(memory(), live);
        await typed(account, 12);
        await account.end();
        const shown = structuredClone(account.outcome());
        live.arrive(other);

        expect(account.outcome()).toEqual(shown);
        expect(account.overview().best.ranked).toBe(40);
        live.arrive(other);
        expect(account.overview().coins).toBe(0);
    });

    test("celebrates nothing by itself", async () => {
        const live = tabs();
        const account = await open(memory(), live);
        live.arrive(other);

        expect(account.outcome()).toBeNull();
        expect(account.overview().streak).toBe(1);
    });

    test("other tabs hear of every run saved here", async () => {
        const live = tabs();
        const account = await open(memory(), live);
        await typed(account, 6);
        await account.end();

        expect(live.told.map((run) => run.to)).toEqual([6]);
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
        day: () => day,
    });
    account.begin("ranked");

    for (const digit of DIGITS.slice(0, 10)) {
        account.type(Number(digit));
    }

    await account.end();
    day = "2026-12-23";
    account.checkDay();

    expect(account.overview().today).toEqual({ goal: 10, best: 0, done: false });
    expect(account.overview().streak).toBe(1);
    expect(overview((await store.load()).runs, day)).toEqual(account.overview());
});

/** Every mode has to finish through the account, or the screens drift apart again. */
test("only the account finishes sessions and saves runs", () => {
    const root = join(import.meta.dirname, "../src");
    const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((file) =>
        /\.tsx?$/.test(file),
    );
    const saving = files.filter((file) =>
        /finishSession|saveRun|saveDraft|closeInterrupted/.test(readFileSync(join(root, file), "utf8")),
    );

    expect(saving.sort()).toEqual(["account/account.ts", "account/store.ts"]);
});
