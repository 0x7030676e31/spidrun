import { readFileSync } from "node:fs";
import {
    assertFails,
    assertSucceeds,
    initializeTestEnvironment,
    type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
    deleteDoc,
    doc,
    type Firestore,
    getDoc,
    serverTimestamp,
    setDoc,
    Timestamp,
    updateDoc,
    writeBatch,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, test } from "vitest";

const RULES_PATH = new URL("../firestore.rules", import.meta.url).pathname;
const MONTH = "accounts/alice/runs/2026-12";
const PLANS = "accounts/alice/settings/plans";

let env: RulesTestEnvironment;

beforeAll(async () => {
    env = await initializeTestEnvironment({
        projectId: "demo-spidrun",
        firestore: { rules: readFileSync(RULES_PATH, "utf8") },
    });
});

beforeEach(async () => {
    await env.clearFirestore();
});

afterAll(async () => {
    await env.cleanup();
});

function db(uid: string | null): Firestore {
    const context = uid === null ? env.unauthenticatedContext() : env.authenticatedContext(uid);

    return context.firestore() as unknown as Firestore;
}

const month = (runs: unknown) => ({ runs, at: serverTimestamp() });
const setting = (rev: number, value: unknown = "{}") => ({ value, rev, at: serverTimestamp() });
const entry = (rev: number, over: object = {}) => ({
    kind: "claim",
    coins: 50,
    items: [],
    rev,
    at: serverTimestamp(),
    ...over,
});

/** Alice with an account, one run, her groups and one claim. */
async function alice(): Promise<Firestore> {
    const own = db("alice");
    await setDoc(doc(own, "accounts/alice"), { v: 1, rev: 0 });
    await setDoc(doc(own, MONTH), month({ a: "1" }));
    await setDoc(doc(own, PLANS), setting(1));
    await claim(own, "level:2", 1);

    return own;
}

function claim(own: Firestore, name: string, rev: number, over: object = {}): Promise<void> {
    const batch = writeBatch(own);
    batch.update(doc(own, "accounts/alice"), { rev });
    batch.set(doc(own, `accounts/alice/ledger/${name}`), entry(rev, over));

    return batch.commit();
}

describe("who may see an account", () => {
    test("its owner", async () => {
        const own = await alice();

        for (const path of ["accounts/alice", MONTH, PLANS, "accounts/alice/ledger/level:2"]) {
            await assertSucceeds(getDoc(doc(own, path)));
        }
    });

    test("nobody else, signed in or not", async () => {
        await alice();

        for (const other of [db("bob"), db(null)]) {
            for (const path of ["accounts/alice", MONTH, PLANS, "accounts/alice/ledger/level:2"]) {
                await assertFails(getDoc(doc(other, path)));
                await assertFails(deleteDoc(doc(other, path)));
            }

            await assertFails(setDoc(doc(other, MONTH), month({ b: "2" }), { merge: true }));
            await assertFails(setDoc(doc(other, PLANS), setting(2)));
        }
    });

    test("nothing outside accounts can be written", async () => {
        const own = await alice();

        await assertFails(setDoc(doc(own, "users/alice"), { goal: 1 }));
        await assertFails(setDoc(doc(own, "leaderboard/x"), { digits: 99_999 }));
        await assertFails(setDoc(doc(own, "accounts/alice/other/x"), { digits: 1 }));
    });
});

describe("runs", () => {
    test("can be added, and sent again unchanged", async () => {
        const own = await alice();

        await assertSucceeds(setDoc(doc(own, MONTH), month({ b: "2" }), { merge: true }));
        await assertSucceeds(setDoc(doc(own, MONTH), month({ a: "1", b: "2" }), { merge: true }));
    });

    test("can't be changed, dropped or removed", async () => {
        const own = await alice();

        await assertFails(setDoc(doc(own, MONTH), month({ a: "999" }), { merge: true }));
        await assertFails(setDoc(doc(own, MONTH), month({ b: "2" })));
        await assertFails(deleteDoc(doc(own, MONTH)));
    });

    test("need an account, the server's time and the right shape", async () => {
        await assertFails(setDoc(doc(db("bob"), "accounts/bob/runs/2026-12"), month({ a: "1" })));

        const own = await alice();
        const next = doc(own, "accounts/alice/runs/2027-01");
        await assertFails(setDoc(next, { runs: { a: "1" }, at: Timestamp.fromMillis(1) }));
        await assertFails(setDoc(next, month(["a"])));
        await assertFails(setDoc(next, { ...month({ a: "1" }), note: "x" }));
    });
});

describe("settings", () => {
    test("take the next change only, so a device that missed one is refused", async () => {
        const own = await alice();

        await assertSucceeds(setDoc(doc(own, PLANS), setting(2, '{"1":[[50,50]]}')));
        await assertFails(setDoc(doc(own, PLANS), setting(2, '{"1":[[100]]}')));
        await assertFails(setDoc(doc(own, PLANS), setting(9)));
        await assertFails(setDoc(doc(own, PLANS), setting(3, { 1: "x" })));
        await assertFails(deleteDoc(doc(own, PLANS)));
    });
});

describe("the ledger", () => {
    test("takes an entry together with the next count", async () => {
        const own = await alice();

        await assertSucceeds(claim(own, "level:3", 2));
    });

    test("refuses an entry alone, a count alone twice, and a device that is behind", async () => {
        const own = await alice();

        await assertFails(setDoc(doc(own, "accounts/alice/ledger/level:3"), entry(2)));
        await assertFails(claim(own, "level:3", 1));
        await assertFails(claim(own, "level:3", 5));
        await assertFails(claim(own, "level:3", 2, { coins: 1.5 }));
        await assertFails(claim(own, "level:3", 2, { kind: "gift" }));
    });

    test("never changes what is in it", async () => {
        const own = await alice();

        await assertFails(claim(own, "level:2", 2));
        await assertFails(updateDoc(doc(own, "accounts/alice/ledger/level:2"), { coins: 5000 }));
        await assertFails(deleteDoc(doc(own, "accounts/alice/ledger/level:2")));
    });
});

describe("a deleted account", () => {
    test("lets its parts go, and takes nothing new", async () => {
        const own = await alice();
        await assertSucceeds(deleteDoc(doc(own, "accounts/alice")));

        await assertFails(setDoc(doc(own, MONTH), month({ late: "1" }), { merge: true }));
        await assertFails(setDoc(doc(own, PLANS), setting(2)));

        for (const path of [MONTH, PLANS, "accounts/alice/ledger/level:2"]) {
            await assertSucceeds(deleteDoc(doc(own, path)));
        }
    });
});
