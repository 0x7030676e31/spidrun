import "fake-indexeddb/auto";
import { createPiDigits, press, type Run, rankedSetup, type Session, startSession } from "@spidrun/core";
import { expect, test } from "vitest";

import { openStore } from "../src/account/store";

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

function draft(id: string): Session {
    const fresh = startSession({ id, ...rankedSetup() });

    return press(fresh, PI, 1, 1000).session;
}

test("what was saved is there when the store is opened again", async () => {
    const name = `store-${named++}`;
    const store = openStore(name);
    await store.saveDraft(draft("a"));
    await store.saveRun(run("b"));

    expect(await openStore(name).load()).toEqual({ runs: [run("b")], drafts: [draft("a")], plans: {} });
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
    await openStore(name).savePlans({ 3: [[50, 50]] });
    await openStore(name).savePlans({ 3: [[40, 60]] });

    expect((await openStore(name).load()).plans).toEqual({ 3: [[40, 60]] });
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
