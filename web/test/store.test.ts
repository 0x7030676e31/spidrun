import "fake-indexeddb/auto";
import {
    createPiDigits,
    type Entry,
    FIRST_WORN,
    NO_PLANS,
    NO_PREFS,
    press,
    type Run,
    rankedSetup,
    type Session,
    startSession,
} from "@spidrun/core";
import { describe, expect, test } from "vitest";

import { type CloudMark, deleteStore, openStore } from "../src/account/store";

const PI = createPiDigits("14159265358979323846");
let named = 0;

const run = (id: string): Run => ({
    id,
    mode: "ranked",
    day: "2026-12-22",
    at: 1,
    from: 1,
    to: 12,
    ms: 4000,
    slips: [13],
    splits: [],
    goal: 10,
    xp: 1500,
    coins: 12,
    earned: [[1, 12]],
    clean: [[1, 12]],
    aided: [],
    bonus: [],
    learned: [],
    checkpoints: [],
});

const entry = (id: string, coins: number): Entry => ({ id, kind: "claim", coins, items: [] });

function draft(id: string): Session {
    const fresh = startSession({ id, ...rankedSetup() });

    return press(fresh, PI, 1, 1000).session;
}

test("what was saved is there when the store is opened again", async () => {
    const name = `store-${named++}`;
    const store = openStore(name);
    await store.saveDraft(draft("a"));
    await store.saveRun(run("b"));

    expect(await openStore(name).load()).toEqual({
        runs: [run("b")],
        drafts: [draft("a")],
        plans: NO_PLANS,
        prefs: NO_PREFS,
        entries: [],
        openings: [],
    });
});

test("saving a run drops its draft and no other", async () => {
    const store = openStore(`store-${named++}`);
    await store.saveDraft(draft("a"));
    await store.saveDraft(draft("b"));
    await store.saveRun(run("a"));

    const saved = await store.load();
    expect(saved.runs.map((r) => r.id)).toEqual(["a"]);
    expect(saved.drafts.map((d) => d.id)).toEqual(["b"]);
});

test("the same run saved twice is there once", async () => {
    const store = openStore(`store-${named++}`);
    await store.saveRun(run("a"));
    await store.saveRun(run("a"));

    expect((await store.load()).runs).toHaveLength(1);
});

test("changed groups are kept", async () => {
    const name = `store-${named++}`;
    await openStore(name).changePlans((all) => ({ ...all, plans: { 3: [[50, 50]] } }));
    await openStore(name).changePlans((all) => ({ ...all, plans: { ...all.plans, 4: [[40, 60]] } }));

    expect((await openStore(name).load()).plans.plans).toEqual({ 3: [[50, 50]], 4: [[40, 60]] });
});

test("two accounts on one device don't see each other", async () => {
    const mine = openStore(`store-${named++}`);
    const other = openStore(`store-${named++}`);
    await mine.saveRun(run("a"));

    expect((await other.load()).runs).toEqual([]);
});

test("a run saved before Peeks were written down has none", async () => {
    const store = openStore(`store-${named++}`);
    const { aided, ...old } = run("old");
    await store.saveRun(old as Run);

    expect(aided).toEqual([]);
    expect((await store.load()).runs).toEqual([run("old")]);
});

describe("the ledger", () => {
    const mark: CloudMark = { format: 1, since: 5, sizes: {}, revs: {}, ledger: 1 };

    test("the first entry of a name stays, until the cloud has another", async () => {
        const store = openStore(`store-${named++}`);

        expect(await store.addEntries([entry("a", 1), entry("b", 2)])).toEqual([
            entry("a", 1),
            entry("b", 2),
        ]);
        expect(await store.addEntries([entry("a", 9)])).toEqual([entry("a", 1)]);

        await store.confirm({ entries: [entry("a", 7)] }, mark);

        expect((await store.load()).entries).toEqual([entry("a", 7), entry("b", 2)]);
        expect(await store.unsentEntries()).toEqual([entry("b", 2)]);
    });

    test("one that depends on the others is made from those that are saved", async () => {
        const name = `store-${named++}`;
        const [here, there] = [openStore(name), openStore(name)];
        const spend = (id: string) => (all: readonly Entry[]) =>
            all.reduce((sum, { coins }) => sum + coins, 0) >= 5 ? entry(id, -5) : null;
        await here.addEntries([entry("a", 5)]);

        const made = await Promise.all([here.addOne(spend("b")), there.addOne(spend("c"))]);
        expect(made).toEqual([entry("b", -5), null]);
        expect((await here.load()).entries).toEqual([entry("a", 5), entry("b", -5)]);
        expect((await here.unsentEntries()).map(({ id }) => id)).toEqual(["a", "b"]);
        expect(await here.addOne(() => entry("a", 9))).toBeNull();
    });

    test("a chest left halfway is still there after a restart", async () => {
        const name = `store-${named++}`;
        await openStore(name).keepOpenings([{ id: "level:10", taps: 2 }]);

        expect((await openStore(name).load()).openings).toEqual([{ id: "level:10", taps: 2 }]);
    });
});

describe("what the cloud has", () => {
    const mark: CloudMark = { format: 1, since: 5, sizes: { "2026-12": 90 }, revs: { plans: 1 }, ledger: 0 };

    test("a run waits until it is confirmed", async () => {
        const store = openStore(`store-${named++}`);
        await store.saveRun(run("a"));
        await store.saveRun(run("b"));
        expect(await store.mark()).toBeNull();
        await store.confirm({ runs: [run("a"), run("far")] }, mark);

        expect((await store.unsent()).map((r) => r.id)).toEqual(["b"]);
        expect((await store.load()).runs.map((r) => r.id)).toEqual(["a", "b", "far"]);
        expect(await store.mark()).toEqual(mark);
    });

    test("what was played before signing in joins it and waits too, however often", async () => {
        const store = openStore(`store-${named++}`);
        await store.confirm({ runs: [run("home")], entries: [entry("a", 5)] }, mark);
        await store.changePlans((all) => ({ ...all, plans: { 1: [[50, 50]] } }));
        await store.changePrefs(() => ({
            ...NO_PREFS,
            prefs: { goal: 90, color: "rose", worn: FIRST_WORN, wish: null },
        }));
        const guest = {
            runs: [run("guest")],
            drafts: [],
            plans: { ...NO_PLANS, plans: { 1: [[100]], 2: [[100]] } },
            prefs: {
                ...NO_PREFS,
                prefs: { goal: 300, color: "lime" as const, worn: FIRST_WORN, wish: null },
            },
            entries: [entry("a", 1), entry("b", 2)],
            openings: [],
        };
        await store.join(guest);
        await store.join(guest);

        const saved = await store.load();
        expect(saved.runs.map((r) => r.id)).toEqual(["guest", "home"]);
        expect(saved.plans.plans).toEqual({ 1: [[50, 50]], 2: [[100]] });
        expect(saved.prefs.prefs).toEqual({ goal: 300, color: "rose", worn: FIRST_WORN, wish: null });
        expect((await store.unsent()).map((r) => r.id)).toEqual(["guest"]);
        expect(saved.entries).toEqual([entry("a", 5), entry("b", 2)]);
        expect(await store.unsentEntries()).toEqual([entry("b", 2)]);
    });

    test("what was moved is forgotten, and what came since stays", async () => {
        const store = openStore(`store-${named++}`);
        await store.saveRun(run("moved"));
        await store.addEntries([entry("a", 1)]);
        await store.changePlans((all) => ({ ...all, plans: { 1: [[50, 50]] } }));
        const moved = await store.load();
        await store.saveRun(run("since"));
        await store.addEntries([entry("b", 2)]);
        await store.forget(moved);

        expect(await store.load()).toMatchObject({
            runs: [run("since")],
            entries: [entry("b", 2)],
            plans: NO_PLANS,
        });
        expect((await store.unsent()).map(({ id }) => id)).toEqual(["since"]);
        expect(await store.unsentEntries()).toEqual([entry("b", 2)]);
    });

    test("a record from before syncing keeps everything, and all of it waits", async () => {
        const name = `store-${named++}`;
        await new Promise<void>((resolve) => {
            const request = indexedDB.open(name, 1);
            request.onupgradeneeded = () => {
                request.result.createObjectStore("runs", { keyPath: "id" }).put(run("a"));
                request.result.createObjectStore("drafts", { keyPath: "id" }).put(draft("b"));
                request.result.createObjectStore("settings").put({ 3: [[100]] }, "plans");
            };
            request.onsuccess = () => {
                request.result.close();
                resolve();
            };
        });
        const store = openStore(name);

        expect(await store.load()).toEqual({
            runs: [run("a")],
            drafts: [draft("b")],
            entries: [],
            openings: [],
            plans: { ...NO_PLANS, plans: { 3: [[100]] } },
            prefs: NO_PREFS,
        });
        expect((await store.unsent()).map((r) => r.id)).toEqual(["a"]);
    });

    test("a deleted record is empty, even while it was open", async () => {
        const name = `store-${named++}`;
        const store = openStore(name);
        await store.saveRun(run("a"));
        await deleteStore(name);

        expect(await store.load()).toEqual({
            runs: [],
            drafts: [],
            entries: [],
            openings: [],
            plans: NO_PLANS,
            prefs: NO_PREFS,
        });
        expect(await store.unsent()).toEqual([]);
    });
});
