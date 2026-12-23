import { NO_PLANS, type Run, type Session, type SharedPlans } from "@spidrun/core";

export interface Saved {
    runs: Run[];
    /** Sessions that never got to finish. */
    drafts: Session[];
    plans: SharedPlans;
}

/** How much of the account in the cloud this device has seen. */
export interface CloudMark {
    /** What runs were packed with when they were read. A newer app reads everything again. */
    format: number;
    /** Everything the cloud took in up to this moment of its own clock is here. */
    since: number;
    /** Roughly how many bytes each document of runs holds. */
    sizes: Readonly<Record<string, number>>;
    /** Which change of the groups this device saw last, 0 for none. */
    plansRev: number;
}

/** What this device keeps for one account. Everything the app shows is worked out from it. */
export interface Store {
    load(): Promise<Saved>;
    saveDraft(session: Session): Promise<void>;
    dropDraft(id: string): Promise<void>;
    /** Saves a run, notes that the cloud doesn't have it and drops its draft, all in one go. */
    saveRun(run: Run): Promise<void>;
    /** Changes the groups from what is saved now, so two tabs never undo each other. */
    changePlans(make: (plans: SharedPlans) => SharedPlans): Promise<SharedPlans>;
    /** Adds what was played before signing in. The groups already here win. */
    join(guest: Saved): Promise<void>;
    /** The runs the cloud hasn't confirmed. */
    unsent(): Promise<Run[]>;
    mark(): Promise<CloudMark | null>;
    /** Keeps runs that are in the cloud, along with how far that brings this device. */
    confirm(runs: readonly Run[], mark: CloudMark): Promise<void>;
}

const VERSION = 2;
const RUNS = "runs";
const DRAFTS = "drafts";
/** The ids of runs the cloud hasn't confirmed. */
const UNSENT = "unsent";
/** One record for each kind of setting, under its own name. */
const SETTINGS = "settings";
const PLANS = "plans";
const MARK = "mark";

function connect(name: string): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(name, VERSION);

        request.onupgradeneeded = ({ oldVersion }) => {
            const db = request.result;

            if (oldVersion < 1) {
                db.createObjectStore(RUNS, { keyPath: "id" });
                db.createObjectStore(DRAFTS, { keyPath: "id" });
                db.createObjectStore(SETTINGS);
            }

            db.createObjectStore(UNSENT);

            if (oldVersion === 1 && request.transaction) {
                upgradeFrom1(request.transaction);
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

/** Before syncing, no run had been sent and the groups were kept alone. */
function upgradeFrom1(tx: IDBTransaction): void {
    const settings = tx.objectStore(SETTINGS);
    const runs = tx.objectStore(RUNS).getAllKeys();
    const plans = settings.get(PLANS);

    runs.onsuccess = () => {
        for (const id of runs.result) {
            tx.objectStore(UNSENT).put(true, id);
        }
    };
    plans.onsuccess = () => {
        if (plans.result) {
            settings.put({ ...NO_PLANS, plans: plans.result }, PLANS);
        }
    };
}

/** Removes everything the device keeps under this name. */
export function deleteStore(name: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.deleteDatabase(name);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

// Runs saved before Peeks were written down don't have them.
const complete = (run: Run): Run => ({ ...run, aided: run.aided ?? [] });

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
                result<SharedPlans | undefined>(tx.objectStore(SETTINGS).get(PLANS)),
            ]);

            return { runs: runs.map(complete), drafts, plans: plans ?? NO_PLANS };
        },

        saveDraft: (session) => change([DRAFTS], (tx) => tx.objectStore(DRAFTS).put(session)),

        dropDraft: (id) => change([DRAFTS], (tx) => tx.objectStore(DRAFTS).delete(id)),

        saveRun: (run) =>
            change([RUNS, DRAFTS, UNSENT], (tx) => {
                tx.objectStore(RUNS).put(run);
                tx.objectStore(UNSENT).put(true, run.id);
                tx.objectStore(DRAFTS).delete(run.id);
            }),

        async changePlans(make) {
            let changed = NO_PLANS;

            await change([SETTINGS], (tx) => {
                const settings = tx.objectStore(SETTINGS);
                const saved: IDBRequest<SharedPlans | undefined> = settings.get(PLANS);
                saved.onsuccess = () => {
                    changed = make(saved.result ?? NO_PLANS);
                    settings.put(changed, PLANS);
                };
            });

            return changed;
        },

        join: (guest) =>
            change([RUNS, DRAFTS, UNSENT, SETTINGS], (tx) => {
                for (const draft of guest.drafts) {
                    tx.objectStore(DRAFTS).put(draft);
                }

                for (const run of guest.runs) {
                    tx.objectStore(RUNS).put(run);
                    tx.objectStore(UNSENT).put(true, run.id);
                }

                const settings = tx.objectStore(SETTINGS);
                const saved: IDBRequest<SharedPlans | undefined> = settings.get(PLANS);
                saved.onsuccess = () => {
                    const mine = saved.result ?? NO_PLANS;
                    settings.put({ ...mine, plans: { ...guest.plans.plans, ...mine.plans } }, PLANS);
                };
            }),

        async unsent() {
            const tx = (await database()).transaction([RUNS, UNSENT]);
            const ids = await result(tx.objectStore(UNSENT).getAllKeys());
            const runs = await Promise.all(
                ids.map((id) => result<Run | undefined>(tx.objectStore(RUNS).get(id))),
            );

            return runs.filter((run) => run !== undefined).map(complete);
        },

        async mark() {
            const tx = (await database()).transaction([SETTINGS]);

            return (await result<CloudMark | undefined>(tx.objectStore(SETTINGS).get(MARK))) ?? null;
        },

        confirm: (runs, mark) =>
            change([RUNS, UNSENT, SETTINGS], (tx) => {
                for (const run of runs) {
                    tx.objectStore(RUNS).put(run);
                    tx.objectStore(UNSENT).delete(run.id);
                }

                tx.objectStore(SETTINGS).put(mark, MARK);
            }),
    };
}
