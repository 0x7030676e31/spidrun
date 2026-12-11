import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
    assertFails,
    assertSucceeds,
    initializeTestEnvironment,
    type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { arrayRemove, arrayUnion, deleteDoc, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, test } from "vitest";

const RULES_PATH = fileURLToPath(new URL("../firestore.rules", import.meta.url));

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

function db(uid: string | null) {
    return uid === null
        ? env.unauthenticatedContext().firestore()
        : env.authenticatedContext(uid).firestore();
}

async function seedLog(uid: string, runs: string[]): Promise<void> {
    await env.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), `users/${uid}/log/2026-12`), { runs });
    });
}

describe("profile and log access", () => {
    test("owner can write and read their profile and log", async () => {
        const alice = db("alice");

        await assertSucceeds(setDoc(doc(alice, "users/alice"), { goal: 3500 }));
        await assertSucceeds(getDoc(doc(alice, "users/alice")));
        await assertSucceeds(setDoc(doc(alice, "users/alice/log/2026-12"), { runs: ["AQID"] }));
        await assertSucceeds(getDoc(doc(alice, "users/alice/log/2026-12")));
    });

    test("another user cannot read or write alice's data", async () => {
        await seedLog("alice", ["AQID"]);
        const bob = db("bob");

        await assertFails(getDoc(doc(bob, "users/alice")));
        await assertFails(setDoc(doc(bob, "users/alice"), { goal: 1 }));
        await assertFails(getDoc(doc(bob, "users/alice/log/2026-12")));
        await assertFails(updateDoc(doc(bob, "users/alice/log/2026-12"), { runs: arrayUnion("X") }));
    });

    test("unauthenticated access is denied", async () => {
        const anon = db(null);

        await assertFails(getDoc(doc(anon, "users/alice")));
        await assertFails(setDoc(doc(anon, "users/alice/log/2026-12"), { runs: [] }));
    });

    test("top-level paths outside users/ are denied", async () => {
        const alice = db("alice");

        await assertFails(setDoc(doc(alice, "leaderboard/x"), { digits: 99_999 }));
        await assertFails(getDoc(doc(alice, "leaderboard/x")));
    });

    test("other subcollections under a user are denied", async () => {
        await assertFails(setDoc(doc(db("alice"), "users/alice/runs/r1"), { digits: 1 }));
    });
});

describe("log is append-only", () => {
    test("arrayUnion append succeeds", async () => {
        await seedLog("alice", ["AQID"]);

        await assertSucceeds(
            updateDoc(doc(db("alice"), "users/alice/log/2026-12"), { runs: arrayUnion("BAUG") }),
        );
    });

    test("an update removing an entry fails", async () => {
        await seedLog("alice", ["AQID", "BAUG"]);

        await assertFails(
            updateDoc(doc(db("alice"), "users/alice/log/2026-12"), { runs: arrayRemove("AQID") }),
        );
    });

    test("an update adding another field fails", async () => {
        await seedLog("alice", ["AQID"]);

        await assertFails(updateDoc(doc(db("alice"), "users/alice/log/2026-12"), { note: "x" }));
    });

    test("creating a log doc with extra fields or non-array runs fails", async () => {
        const alice = db("alice");

        await assertFails(setDoc(doc(alice, "users/alice/log/2026-12"), { runs: [], extra: 1 }));
        await assertFails(setDoc(doc(alice, "users/alice/log/2026-11"), { runs: "AQID" }));
    });

    test("owner cannot delete a log doc (no delete-and-recreate around append-only)", async () => {
        await seedLog("alice", ["AQID"]);

        await assertFails(deleteDoc(doc(db("alice"), "users/alice/log/2026-12")));
    });
});
