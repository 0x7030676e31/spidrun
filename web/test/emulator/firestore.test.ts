import "fake-indexeddb/auto";
import { type Entry, FIRST_WORN, NO_PLANS, NO_PREFS, type Run } from "@spidrun/core";
import { deleteApp, type FirebaseApp, initializeApp } from "firebase/app";
import { connectAuthEmulator, GoogleAuthProvider, getAuth, signInWithCredential } from "firebase/auth";
import { connectFirestoreEmulator, doc, getDoc, getFirestore } from "firebase/firestore/lite";
import { afterEach, expect, test, vi } from "vitest";

import { openStore } from "../../src/account/store";
import { firestoreCloud } from "../../src/sync/firestore";
import { openSync, type Sync } from "../../src/sync/sync";

const apps: FirebaseApp[] = [];
const syncs: Sync[] = [];
let count = 0;

const run = (id: string, day = "2026-12-23"): Run => ({
    id,
    mode: "ranked",
    day,
    at: 1_798_000_000_000,
    from: 1,
    to: 12,
    ms: 4000,
    slips: [13],
    splits: [],
    goal: 10,
    xp: 1200,
    coins: 12,
    earned: [[1, 12]],
    clean: [],
    aided: [],
    bonus: [],
    learned: [],
    checkpoints: [],
});

/** A device signed in as `who`, against the emulator. */
async function device(who: string, port = 8080) {
    const app = initializeApp({ apiKey: "demo", projectId: "demo-spidrun" }, `device-${count++}`);
    apps.push(app);
    const auth = getAuth(app);
    const db = getFirestore(app);
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", port);
    const token = JSON.stringify({ sub: who, email: `${who}@example.com`, email_verified: true });
    const { user } = await signInWithCredential(auth, GoogleAuthProvider.credential(token));
    const store = openStore(`emulator-${count++}`);
    const cloud = firestoreCloud(db, user.uid, async () => auth.currentUser !== null);
    const sync = openSync({ store, cloud, receive: () => {} });
    syncs.push(sync);

    return {
        db,
        uid: user.uid,
        signOut: () => auth.signOut(),
        store,
        cloud,
        sync,
        ids: async () => (await store.load()).runs.map((r) => r.id),
    };
}

const someone = () => `p${Date.now()}-${count++}`;

afterEach(async () => {
    for (const sync of syncs.splice(0)) {
        sync.stop();
    }

    await Promise.all(apps.splice(0).map(deleteApp));
});

test("two devices end up with the same runs, unchanged", async () => {
    const who = someone();
    const [a, b] = [await device(who), await device(who)];
    await a.store.saveRun(run("a"));
    await b.store.saveRun(run("b", "2026-11-30"));
    await Promise.all([a.sync.refresh(), b.sync.refresh()]);
    expect([a.sync.state(), b.sync.state()]).toEqual(["saved", "saved"]);
    await Promise.all([a.sync.refresh(), b.sync.refresh()]);

    expect((await a.store.load()).runs).toEqual([run("a"), run("b", "2026-11-30")]);
    expect((await b.store.load()).runs).toEqual((await a.store.load()).runs);
});

test("two devices adding to the same month at once lose nothing", async () => {
    const who = someone();
    const [a, b] = [await device(who), await device(who)];
    await Promise.all([a.sync.refresh(), b.sync.refresh()]);

    for (let n = 0; n < 6; n++) {
        await Promise.all([a.store.saveRun(run(`a${n}`)), b.store.saveRun(run(`b${n}`))]);
        await Promise.all([a.sync.send(), b.sync.send()]);
    }

    await a.sync.refresh();
    expect(await a.ids()).toHaveLength(12);
});

test("groups changed on both: different chunks merge, the same one clashes", async () => {
    const who = someone();
    const [a, b] = [await device(who), await device(who)];
    await Promise.all([a.sync.refresh(), b.sync.refresh()]);
    await a.store.changePlans((all) => ({ ...all, plans: { 1: [[50, 50]], 2: [[100]] } }));
    await b.store.changePlans((all) => ({ ...all, plans: { 1: [[25, 75]], 3: [[100]] } }));
    await a.sync.send();
    await b.sync.send();
    await a.sync.refresh();

    expect((await b.store.load()).plans.clashes).toEqual({ 1: [[50, 50]] });
    expect((await a.store.load()).plans.plans).toEqual({ 1: [[50, 50]], 2: [[100]], 3: [[100]] });
});

test("a goal and a color picked on two devices are on both", async () => {
    const who = someone();
    const [a, b] = [await device(who), await device(who)];
    await Promise.all([a.sync.refresh(), b.sync.refresh()]);
    await a.store.changePrefs((all) => ({ ...all, prefs: { ...all.prefs, goal: 700, flags: [100] } }));
    await b.store.changePrefs((all) => ({ ...all, prefs: { ...all.prefs, color: "rose" } }));
    await a.sync.send();
    await b.sync.send();
    await a.sync.refresh();

    const both = { goal: 700, flags: [100], color: "rose", worn: FIRST_WORN };
    expect((await a.store.load()).prefs.prefs).toEqual(both);
    expect((await b.store.load()).prefs.prefs).toEqual(both);
});

test("nothing answers without a connection, so it waits", async () => {
    const a = await device(someone(), 9);
    await a.store.saveRun(run("a"));
    await a.sync.refresh();

    expect([a.sync.state(), a.sync.unsent()]).toEqual(["waiting", 1]);
});

test("someone who was signed out is asked to sign in again, and loses nothing", async () => {
    const a = await device(someone());
    await a.sync.refresh();
    await a.store.saveRun(run("a"));
    await a.signOut();
    await a.sync.send();

    expect([a.sync.state(), a.sync.unsent()]).toEqual(["locked", 1]);
});

test("a deleted account leaves nothing, and the other device is told", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const who = someone();
    const [a, b] = [await device(who), await device(who)];
    await a.store.saveRun(run("a"));
    await a.store.changePlans((all) => ({ ...all, plans: { 1: [[50, 50]] } }));
    await a.sync.refresh();
    await b.sync.refresh();
    await a.cloud.erase();

    for (const part of ["runs/2026-12", "settings/plans"]) {
        expect((await getDoc(doc(a.db, `accounts/${a.uid}/${part}`))).exists()).toBe(false);
    }

    await b.store.saveRun(run("late"));
    await b.sync.send();
    expect(b.sync.state()).toBe("gone");
    expect((await getDoc(doc(a.db, `accounts/${a.uid}`))).exists()).toBe(false);
});

test("two devices claim and open at once: each entry is there once, and both know the same", async () => {
    const who = someone();
    const [a, b] = [await device(who), await device(who)];
    const entry = (id: string, coins: number): Entry => ({ id, kind: "claim", coins, items: ["freeze"] });
    const entries = async (of: typeof a) => (await of.store.load()).entries;
    await a.sync.refresh();
    await b.sync.refresh();
    await a.store.addEntries([entry("quest:1", 25), entry("a", 1)]);
    await b.store.addEntries([entry("quest:1", 25), entry("b", 2)]);
    await Promise.all([a.sync.send(), b.sync.send()]);

    const known = new Set((await entries(b)).map(({ id }) => id));
    expect(known.has("open:x")).toBe(false);
    expect(await a.sync.post(() => entry("open:x", 40))).toEqual(entry("open:x", 40));

    let asked = 0;
    expect(await b.sync.post(() => (asked++ === 0 ? entry("open:x", 100) : null))).toBeNull();
    await a.sync.refresh();

    expect(await entries(a)).toEqual(await entries(b));
    expect((await entries(a)).map(({ id }) => id)).toEqual(["a", "b", "open:x", "quest:1"]);
    expect((await entries(b)).find(({ id }) => id === "open:x")?.coins).toBe(40);
    expect([a.sync.state(), b.sync.state()]).toEqual(["saved", "saved"]);
});

test("a heavy month still takes one more run", async () => {
    const who = someone();
    const a = await device(who);
    await a.store.join({
        runs: Array.from({ length: 6500 }, (_, n) => run(`run-${n}`)),
        drafts: [],
        plans: NO_PLANS,
        prefs: NO_PREFS,
        entries: [],
        openings: [],
    });
    await a.sync.refresh();
    await a.store.saveRun(run("one-more"));
    await a.sync.send();
    expect([a.sync.state(), a.sync.unsent()]).toEqual(["saved", 0]);

    const b = await device(who);
    await b.sync.refresh();
    expect(await b.ids()).toHaveLength(6501);
});
