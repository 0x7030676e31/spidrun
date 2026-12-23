import { packPlans, packRun, type Run, unpackPlans, unpackRun } from "@spidrun/core";
import { FirebaseError } from "firebase/app";
import {
    collection,
    deleteDoc,
    doc,
    type Firestore,
    getDoc,
    getDocs,
    query,
    serverTimestamp,
    setDoc,
    Timestamp,
    where,
    writeBatch,
} from "firebase/firestore/lite";

import { type Cloud, CloudError } from "./cloud";
import { sizeOfRun } from "./parts";

const PLANS = "plans";
const PARTS = ["runs", "settings", "ledger"];
/** The clock of a write can be a little behind the moment others can read it, so the last minute is read again. */
const OVERLAP = 60_000;
/** Without a connection some browsers never answer. */
const PATIENCE = 20_000;
/** The most deletions in one batch. */
const BATCH = 400;

const REFUSALS = new Set(["permission-denied", "invalid-argument", "failed-precondition"]);

/** One account in Firestore, through its small client that keeps nothing on the device. */
export function firestoreCloud(db: Firestore, uid: string, isSignedIn: () => Promise<boolean>): Cloud {
    const root = doc(db, "accounts", uid);
    const plansAt = doc(root, "settings", PLANS);

    /** Gives up after a while, and says why in the app's own terms. */
    const answered = async <T>(ask: () => Promise<T>): Promise<T> => {
        let alarm: ReturnType<typeof setTimeout> | undefined;
        const late = new Promise<never>((_, reject) => {
            alarm = setTimeout(() => reject(new Error("no answer")), PATIENCE);
        });

        try {
            if (!(await Promise.race([isSignedIn(), late]))) {
                throw new CloudError("locked", "nobody is signed in");
            }

            return await Promise.race([ask(), late]);
        } catch (error) {
            throw error instanceof CloudError ? error : new CloudError(kindOf(error), error);
        } finally {
            clearTimeout(alarm);
        }
    };

    const exists = async (): Promise<boolean> => (await getDoc(root)).exists();

    /** Allowed only once the account itself is gone. */
    const clearParts = async (): Promise<void> => {
        for (const part of PARTS) {
            const { docs } = await getDocs(collection(root, part));

            for (let from = 0; from < docs.length; from += BATCH) {
                const batch = writeBatch(db);

                for (const { ref } of docs.slice(from, from + BATCH)) {
                    batch.delete(ref);
                }

                await batch.commit();
            }
        }
    };

    const make = async (): Promise<void> => {
        if (await exists()) {
            return;
        }

        try {
            await clearParts();
            await setDoc(root, { v: 1, rev: 0 });
        } catch (error) {
            // Another device signing in at the same moment may have made it first.
            if (!(await exists())) {
                throw error;
            }
        }
    };

    const newerThan = (part: string, since: number) => {
        const all = collection(root, part);

        return since === 0
            ? all
            : query(all, where("at", ">", Timestamp.fromMillis(Math.max(0, since - OVERLAP))));
    };

    return {
        exists: () => answered(exists),

        open: () => answered(make),

        changes: (since) =>
            answered(async () => {
                const [parts, settings] = await Promise.all([
                    getDocs(newerThan("runs", since)),
                    getDocs(newerThan("settings", since)),
                ]);
                const runs: Run[] = [];
                const sizes: Record<string, number> = {};
                let until = since;

                for (const part of parts.docs) {
                    const { runs: packed, at } = part.data();
                    const read = Object.entries(packed).flatMap(([id, run]) => unpackRun(id, run) ?? []);
                    runs.push(...read);
                    sizes[part.id] = read.reduce((sum, run) => sum + sizeOfRun(run), 0);
                    until = Math.max(until, at.toMillis());
                }

                for (const setting of settings.docs) {
                    until = Math.max(until, setting.data().at.toMillis());
                }

                const changed = settings.docs.find((setting) => setting.id === PLANS)?.data();

                return {
                    runs,
                    sizes,
                    plans: changed ? { plans: unpackPlans(changed.value), rev: changed.rev } : null,
                    until,
                };
            }),

        addRuns: (part, runs) =>
            answered(() =>
                setDoc(
                    doc(root, "runs", part),
                    {
                        runs: Object.fromEntries(runs.map((run) => [run.id, packRun(run)])),
                        at: serverTimestamp(),
                    },
                    { merge: true },
                ),
            ),

        putPlans: (plans, rev) =>
            answered(() =>
                setDoc(plansAt, { value: packPlans(plans), rev, at: serverTimestamp() }).then(
                    () => true,
                    async (error: unknown) => {
                        // Refused either for being behind, or for good.
                        if (codeOf(error) === "permission-denied" && (await exists())) {
                            const there = (await getDoc(plansAt)).data();

                            if ((there?.rev ?? 0) !== rev - 1) {
                                return false;
                            }
                        }

                        throw error;
                    },
                ),
            ),

        erase: () => answered(() => deleteDoc(root).then(clearParts)),
    };
}

function codeOf(error: unknown): string {
    return error instanceof FirebaseError ? error.code.replace("firestore/", "") : "";
}

function kindOf(error: unknown): CloudError["kind"] {
    const code = codeOf(error);

    return code === "unauthenticated" ? "locked" : REFUSALS.has(code) ? "refused" : "away";
}
