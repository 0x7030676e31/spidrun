import type { Plans, Run, Session } from "@spidrun/core";

export interface Saved {
    runs: Run[];
    /** Sessions that never got to finish. */
    drafts: Session[];
    plans: Plans;
}

/** What this device keeps for one account. Everything the app shows is worked out from it. */
export interface Store {
    load(): Promise<Saved>;
    saveDraft(session: Session): Promise<void>;
    dropDraft(id: string): Promise<void>;
    /** Saves a run and drops its draft in one go, so it can't be lost between the two or counted twice. */
    saveRun(run: Run): Promise<void>;
    savePlans(plans: Plans): Promise<void>;
}

const VERSION = 1;
const RUNS = "runs";
const DRAFTS = "drafts";
/** One record for each kind of setting, under its own name. */
const SETTINGS = "settings";
const PLANS = "plans";

function connect(name: string): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(name, VERSION);

        request.onupgradeneeded = () => {
            request.result.createObjectStore(RUNS, { keyPath: "id" });
            request.result.createObjectStore(DRAFTS, { keyPath: "id" });
            request.result.createObjectStore(SETTINGS);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function result<T>(request: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

export function openStore(name: string): Store {
    let connection: Promise<IDBDatabase> | null = null;

    /** Phones close the database of an app left in the background, so it is opened again when that happened. */
    const database = (): Promise<IDBDatabase> => {
        if (connection === null) {
            const opening = connect(name);
            const forget = (): void => {
                connection = null;
            };

            opening.then((db) => {
                db.onclose = forget;
                db.onversionchange = () => {
                    db.close();
                    forget();
                };
            }, forget);
            connection = opening;
        }

        return connection;
    };

    /** Resolves once the change is committed, not when it was only asked for. */
    const change = async (stores: string[], make: (tx: IDBTransaction) => void): Promise<void> => {
        const db = await database();

        return new Promise((resolve, reject) => {
            const tx = db.transaction(stores, "readwrite");
            tx.oncomplete = () => resolve();
            tx.onabort = () => reject(tx.error);
            make(tx);
        });
    };

    return {
        async load() {
            const tx = (await database()).transaction([RUNS, DRAFTS, SETTINGS]);
            const [runs, drafts, plans] = await Promise.all([
                result<Run[]>(tx.objectStore(RUNS).getAll()),
                result<Session[]>(tx.objectStore(DRAFTS).getAll()),
                result<Plans | undefined>(tx.objectStore(SETTINGS).get(PLANS)),
            ]);

            // Runs saved before Peeks were written down don't have them.
            return {
                runs: runs.map((run) => ({ ...run, aided: run.aided ?? [] })),
                drafts,
                plans: plans ?? {},
            };
        },

        saveDraft: (session) => change([DRAFTS], (tx) => tx.objectStore(DRAFTS).put(session)),

        dropDraft: (id) => change([DRAFTS], (tx) => tx.objectStore(DRAFTS).delete(id)),

        saveRun: (run) =>
            change([RUNS, DRAFTS], (tx) => {
                tx.objectStore(RUNS).put(run);
                tx.objectStore(DRAFTS).delete(run.id);
            }),

        savePlans: (plans) => change([SETTINGS], (tx) => tx.objectStore(SETTINGS).put(plans, PLANS)),
    };
}
