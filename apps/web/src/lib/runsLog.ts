import { decodeRun, encodeRun, monthKey, type RunRecord } from "@spidrun/core";
import {
    arrayUnion,
    collection,
    doc,
    type Firestore,
    type FirestoreError,
    getDocs,
    onSnapshot,
    type QuerySnapshot,
    type Unsubscribe,
    writeBatch,
} from "firebase/firestore";

function logCollection(db: Firestore, uid: string) {
    return collection(db, "users", uid, "log");
}

function entriesOf(snapshot: QuerySnapshot): string[] {
    return snapshot.docs.flatMap((d) => {
        const runs: unknown = d.get("runs");

        return Array.isArray(runs) ? runs.filter((r): r is string => typeof r === "string") : [];
    });
}

function tryDecode(encoded: string): RunRecord | null {
    try {
        return decodeRun(encoded);
    } catch (error) {
        console.warn("skipping an unreadable run record", encoded, error);

        return null;
    }
}

export async function appendRun(db: Firestore, uid: string, record: RunRecord): Promise<void> {
    await appendEncoded(db, uid, [encodeRun(record)]);
}

/** Entries that can't be decoded are skipped, since their month is unknown. */
export async function appendEncoded(db: Firestore, uid: string, encoded: string[]): Promise<void> {
    const byMonth = new Map<string, string[]>();

    for (const entry of encoded) {
        const record = tryDecode(entry);

        if (record !== null) {
            const month = monthKey(record.localDay);
            byMonth.set(month, [...(byMonth.get(month) ?? []), entry]);
        }
    }

    if (byMonth.size === 0) {
        return;
    }

    const batch = writeBatch(db);

    for (const [month, entries] of byMonth) {
        batch.set(doc(db, "users", uid, "log", month), { runs: arrayUnion(...entries) }, { merge: true });
    }

    await batch.commit();
}

export async function readAllEncoded(db: Firestore, uid: string): Promise<string[]> {
    return entriesOf(await getDocs(logCollection(db, uid)));
}

/** Delivers every decodable run in the log, sorted by createdAt, on each change. */
export function subscribeRuns(
    db: Firestore,
    uid: string,
    onRuns: (runs: RunRecord[]) => void,
    onError?: (error: FirestoreError) => void,
): Unsubscribe {
    return onSnapshot(
        logCollection(db, uid),
        (snapshot) => {
            const runs = entriesOf(snapshot)
                .map(tryDecode)
                .filter((r): r is RunRecord => r !== null)
                .sort((a, b) => a.createdAt - b.createdAt);

            onRuns(runs);
        },
        onError,
    );
}
