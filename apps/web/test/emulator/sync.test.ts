import { defaultProfile, encodeRun, type Profile, type RunRecord, sanitizeProfile } from "@spidrun/core";
import { deleteApp } from "firebase/app";
import { GoogleAuthProvider, signInWithCredential, type User } from "firebase/auth";
import { disableNetwork, doc, enableNetwork, setDoc, type Unsubscribe } from "firebase/firestore";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { PENDING_MERGE_KEY, replayPendingMerge, signInAsGuest, signInOrLink } from "../../src/lib/auth";
import { type FirebaseHandles, initFirebase } from "../../src/lib/firebase";
import { saveProfile, subscribeProfile } from "../../src/lib/profileDoc";
import { appendRun, readAllEncoded, subscribeRuns } from "../../src/lib/runsLog";

const PROJECT = "demo-spidrun";
const EMULATOR_ENV = { VITE_USE_EMULATORS: "true" };

let open: FirebaseHandles[] = [];
let appCount = 0;

function handles(): FirebaseHandles {
    appCount += 1;
    const h = initFirebase(EMULATOR_ENV, `sync-test-${appCount}`);
    open.push(h);

    return h;
}

async function clearEmulators(): Promise<void> {
    await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, {
        method: "DELETE",
    });
    await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJECT}/accounts`, { method: "DELETE" });
}

beforeEach(async () => {
    await clearEmulators();
});

afterEach(async () => {
    await Promise.all(open.map((h) => deleteApp(h.app)));
    open = [];
    vi.restoreAllMocks();
});

function googleCredential(sub: string) {
    return GoogleAuthProvider.credential(
        JSON.stringify({ sub, email: `${sub}@example.com`, email_verified: true }),
    );
}

async function signInGoogle(h: FirebaseHandles, sub: string): Promise<User> {
    return (await signInWithCredential(h.auth, googleCredential(sub))).user;
}

function record(overrides: Partial<RunRecord> = {}): RunRecord {
    return {
        mode: "ranked",
        inputStyle: "classic",
        startDigit: 1,
        endPos: 42,
        digits: 42,
        livesLeft: 1,
        durationMs: 30_120,
        splits: [10_000, 20_000],
        mistakes: [17, 43],
        chunkTarget: null,
        threshold: 100,
        challengePassed: null,
        localDay: "2026-12-11",
        createdAt: Date.UTC(2026, 11, 11, 9, 30, 0, 250),
        ...overrides,
    };
}

/** Resolves with the first value a subscription delivers that satisfies the predicate. */
function firstMatching<T>(
    subscribe: (deliver: (value: T) => void) => Unsubscribe,
    matches: (value: T) => boolean,
): Promise<T> {
    return new Promise((resolve) => {
        let unsubscribe: Unsubscribe | null = null;
        let done = false;

        unsubscribe = subscribe((value) => {
            if (!done && matches(value)) {
                done = true;
                unsubscribe?.();
                resolve(value);
            }
        });

        if (done) {
            unsubscribe();
        }
    });
}

function runsOf(h: FirebaseHandles, uid: string, count: number): Promise<RunRecord[]> {
    return firstMatching(
        (deliver) => subscribeRuns(h.db, uid, deliver),
        (runs) => runs.length === count,
    );
}

describe("runs log", () => {
    test("appendRun then subscribeRuns delivers the decoded record", async () => {
        const h = handles();
        const user = await signInGoogle(h, "alice");
        const run = record();

        await appendRun(h.db, user.uid, run);

        expect(await runsOf(h, user.uid, 1)).toEqual([run]);
    });

    test("runs in different months land in different log docs, sorted by createdAt", async () => {
        const h = handles();
        const user = await signInGoogle(h, "alice");
        const december = record();
        const november = record({ localDay: "2026-11-30", createdAt: Date.UTC(2026, 10, 30, 20) });

        await appendRun(h.db, user.uid, december);
        await appendRun(h.db, user.uid, november);

        expect(await runsOf(h, user.uid, 2)).toEqual([november, december]);

        const encoded = await readAllEncoded(h.db, user.uid);
        expect(encoded.sort()).toEqual([encodeRun(december), encodeRun(november)].sort());
    });

    test("appending the same record twice stores it once", async () => {
        const h = handles();
        const user = await signInGoogle(h, "alice");

        await appendRun(h.db, user.uid, record());
        await appendRun(h.db, user.uid, record());

        expect(await readAllEncoded(h.db, user.uid)).toEqual([encodeRun(record())]);
    });

    test("a log doc containing garbage still delivers the valid runs", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const h = handles();
        const user = await signInGoogle(h, "alice");
        const run = record();

        await setDoc(doc(h.db, "users", user.uid, "log", "2026-12"), { runs: ["garbage", encodeRun(run)] });

        expect(await runsOf(h, user.uid, 1)).toEqual([run]);
        expect(warn).toHaveBeenCalled();
    });
});

describe("profile", () => {
    test("a missing profile doc gives the defaults", async () => {
        const h = handles();
        const user = await signInGoogle(h, "alice");

        const profile = await firstMatching<Profile>(
            (deliver) => subscribeProfile(h.db, user.uid, deliver),
            () => true,
        );

        expect(profile).toEqual(defaultProfile());
    });

    test("a profile doc with invalid fields is sanitized", async () => {
        const h = handles();
        const user = await signInGoogle(h, "alice");

        await setDoc(doc(h.db, "users", user.uid), { keypad: 7, goal: 3500 });

        const profile = await firstMatching<Profile>(
            (deliver) => subscribeProfile(h.db, user.uid, deliver),
            (p) => p.goal === 3500,
        );

        expect(profile).toEqual(sanitizeProfile({ keypad: 7, goal: 3500 }));
        expect(profile.keypad).toBe(defaultProfile().keypad);
    });
    test("saveProfile merges a patch into the stored profile", async () => {
        const h = handles();
        const user = await signInGoogle(h, "alice");

        await saveProfile(h.db, user.uid, { goal: 3500 });
        await saveProfile(h.db, user.uid, { volume: 0 });

        const profile = await firstMatching<Profile>(
            (deliver) => subscribeProfile(h.db, user.uid, deliver),
            (p) => p.volume === 0,
        );

        expect(profile).toEqual({ ...defaultProfile(), goal: 3500, volume: 0 });
    });

    test("two devices adding claims and purchases from the same base keep both", async () => {
        const h = handles();
        const user = await signInGoogle(h, "alice");
        const day = "2026-12-11";

        for (const key of ["1:Gold:0", "2:Gold:0", "1:Gold:0"])
            await saveProfile(h.db, user.uid, { masteryClaims: [{ key, decimals: 15 }] });
        await saveProfile(h.db, user.uid, { claims: [{ day, quest: 0, decimals: 15 }] });
        await saveProfile(h.db, user.uid, { claims: [{ day, quest: 1, decimals: 40 }] });
        await saveProfile(h.db, user.uid, { purchases: [{ day, item: "freeze", price: 100 }] });
        await saveProfile(h.db, user.uid, { purchases: [{ day, item: "look:cap", price: 150 }] });

        const profile = await firstMatching<Profile>(
            (deliver) => subscribeProfile(h.db, user.uid, deliver),
            (p) => p.purchases.length > 1,
        );

        expect(profile.masteryClaims.map((c) => c.key)).toEqual(["1:Gold:0", "2:Gold:0"]);
        expect(profile.claims).toEqual([
            { day, quest: 0, decimals: 15 },
            { day, quest: 1, decimals: 40 },
        ]);
        expect(profile.purchases.map((p) => p.item)).toEqual(["freeze", "look:cap"]);
    });
});

describe("guest sign-in", () => {
    test("linking a guest to a fresh account keeps the uid and the runs", async () => {
        const h = handles();
        const guest = await signInAsGuest(h);
        const run = record();

        await appendRun(h.db, guest.uid, run);
        const user = await signInOrLink(h, googleCredential("fresh"));

        expect(user.uid).toBe(guest.uid);
        expect(user.isAnonymous).toBe(false);
        expect(await runsOf(h, user.uid, 1)).toEqual([run]);
    });

    test("linking a guest to an existing account merges the guest's runs into it", async () => {
        const shared = record();
        const guestOnly = record({ digits: 7, endPos: 7, createdAt: Date.UTC(2026, 11, 11, 10) });

        const owner = handles();
        const account = await signInGoogle(owner, "alice");
        await appendRun(owner.db, account.uid, shared);

        const h = handles();
        const guest = await signInAsGuest(h);
        await appendRun(h.db, guest.uid, shared);
        await appendRun(h.db, guest.uid, guestOnly);
        await saveProfile(h.db, guest.uid, { masteryClaims: [{ key: "1:Gold:0", decimals: 15 }] });

        const user = await signInOrLink(h, googleCredential("alice"));

        expect(user.uid).toBe(account.uid);
        expect(h.auth.currentUser?.uid).toBe(account.uid);
        expect((await readAllEncoded(h.db, account.uid)).sort()).toEqual(
            [encodeRun(shared), encodeRun(guestOnly)].sort(),
        );
        expect(await runsOf(h, account.uid, 2)).toEqual([shared, guestOnly]);
        expect(
            (
                await firstMatching<Profile>(
                    (deliver) => subscribeProfile(h.db, account.uid, deliver),
                    () => true,
                )
            ).masteryClaims,
        ).toEqual([{ key: "1:Gold:0", decimals: 15 }]);
    });
});

function memoryStorage(): Storage {
    const items = new Map<string, string>();

    return {
        get length() {
            return items.size;
        },
        clear: () => items.clear(),
        getItem: (key) => items.get(key) ?? null,
        key: (index) => [...items.keys()][index] ?? null,
        removeItem: (key) => {
            items.delete(key);
        },
        setItem: (key, value) => {
            items.set(key, value);
        },
    };
}

describe("pending guest merge", () => {
    beforeEach(() => {
        vi.stubGlobal("localStorage", memoryStorage());
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    test("a stashed merge is replayed into the signed-in account and cleared", async () => {
        const existing = record();
        const stashed = record({ digits: 7, endPos: 7, createdAt: Date.UTC(2026, 11, 11, 10) });
        const h = handles();
        const user = await signInGoogle(h, "alice");
        await appendRun(h.db, user.uid, existing);

        localStorage.setItem(PENDING_MERGE_KEY, JSON.stringify([encodeRun(stashed), encodeRun(existing)]));
        await replayPendingMerge(h);

        expect((await readAllEncoded(h.db, user.uid)).sort()).toEqual(
            [encodeRun(existing), encodeRun(stashed)].sort(),
        );
        expect(localStorage.getItem(PENDING_MERGE_KEY)).toBeNull();
    });

    test("a new stash with no verified recipient cannot transfer data", async () => {
        const h = handles();
        const account = await signInGoogle(h, "bob");
        localStorage.setItem(
            PENDING_MERGE_KEY,
            JSON.stringify({ uid: null, runs: [encodeRun(record())], masteryClaims: [] }),
        );
        await replayPendingMerge(h);
        expect(await readAllEncoded(h.db, account.uid)).toEqual([]);
    });
    test("only the intended account replays interrupted claims", async () => {
        const h = handles();
        const account = await signInGoogle(h, "alice");
        const stash = {
            uid: account.uid,
            runs: [encodeRun(record())],
            masteryClaims: [{ key: "1:Gold:0", decimals: 15 }],
        };
        const other = await signInGoogle(h, "bob");
        localStorage.setItem(PENDING_MERGE_KEY, JSON.stringify(stash));
        await replayPendingMerge(h);
        expect(await readAllEncoded(h.db, other.uid)).toEqual([]);
        await signInGoogle(h, "alice");
        for (let i = 0; i < 2; i++) {
            localStorage.setItem(PENDING_MERGE_KEY, JSON.stringify(stash));
            await replayPendingMerge(h);
        }
        expect(
            (
                await firstMatching<Profile>(
                    (deliver) => subscribeProfile(h.db, account.uid, deliver),
                    () => true,
                )
            ).masteryClaims,
        ).toEqual(stash.masteryClaims);
        expect(await readAllEncoded(h.db, account.uid)).toEqual(stash.runs);
    });
    test("a guest session leaves the stash for a later sign-in", async () => {
        const h = handles();
        const guest = await signInAsGuest(h);
        const stash = JSON.stringify([encodeRun(record())]);

        localStorage.setItem(PENDING_MERGE_KEY, stash);
        await replayPendingMerge(h);

        expect(await readAllEncoded(h.db, guest.uid)).toEqual([]);
        expect(localStorage.getItem(PENDING_MERGE_KEY)).toBe(stash);
    });

    test("merging into an existing account clears the stash once the runs are appended", async () => {
        const owner = handles();
        const account = await signInGoogle(owner, "alice");

        const h = handles();
        const guest = await signInAsGuest(h);
        await appendRun(h.db, guest.uid, record());

        await signInOrLink(h, googleCredential("alice"));

        expect(await readAllEncoded(h.db, account.uid)).toEqual([encodeRun(record())]);
        expect(localStorage.getItem(PENDING_MERGE_KEY)).toBeNull();
    });
});

test("offline chest retries converge with another device after reconnection", async () => {
    const a = handles(),
        b = handles();
    const { uid } = await signInGoogle(a, "offline");
    await signInGoogle(b, "offline");
    const first = { key: "1:Gold:0", decimals: 15 },
        second = { key: "2:Gold:0", decimals: 40 };
    await disableNetwork(a.db);
    const write = saveProfile(a.db, uid, { masteryClaims: [first] });
    await saveProfile(b.db, uid, { masteryClaims: [first, second] });
    await enableNetwork(a.db);
    await write;
    await saveProfile(a.db, uid, { masteryClaims: [first] });
    const next = handles();
    await signInGoogle(next, "offline");
    const profile = await firstMatching<Profile>(
        (deliver) => subscribeProfile(next.db, uid, deliver),
        (p) => p.masteryClaims.length > 0,
    );
    expect(profile.masteryClaims).toEqual([first, second]);
});
