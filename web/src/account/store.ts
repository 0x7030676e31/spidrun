import {
    completePrefs,
    type Entry,
    meetPrefs,
    NO_PLANS,
    NO_PREFS,
    type Run,
    type Session,
    type SharedPlans,
    type SharedPrefs,
} from "@spidrun/core";

export interface Saved {
    runs: Run[];
    /** Sessions that never got to finish. */
    drafts: Session[];
    plans: SharedPlans;
    prefs: SharedPrefs;
    /** The ledger. */
    entries: Entry[];
    openings: Opening[];
}

/** A chest that was tapped but not opened all the way. What it holds is settled and saved already. */
export interface Opening {
    /** The chest's. */
    id: string;
    taps: number;
}

/** What the account keeps besides runs, each in a document of its own. */
export type SettingName = "plans" | "prefs";

/** How much of the account in the cloud this device has seen. */
export interface CloudMark {
    /** What runs were packed with when they were read. A newer app reads everything again. */
    format: number;
    /** Everything the cloud took in up to this moment of its own clock is here. */
    since: number;
    /** Roughly how many bytes each document of runs holds. */
    sizes: Readonly<Record<string, number>>;
    /** Which change of each setting this device saw last, if any. */
    revs: Readonly<Partial<Record<SettingName, number>>>;
    /** How many entries of the ledger are here, of those the cloud has. */
    ledger: number;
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
    changePrefs(make: (prefs: SharedPrefs) => SharedPrefs): Promise<SharedPrefs>;
    /** Adds entries the cloud doesn't have. Answers with what is there now: one that was there already stays. */
    addEntries(entries: readonly Entry[]): Promise<Entry[]>;
    /**
     * Adds the entry `make` answers with, given all that are saved, so two tabs can't spend the same coins. Null when it
     * made none or the name was taken.
     */
    addOne(make: (saved: readonly Entry[]) => Entry | null): Promise<Entry | null>;
    keepOpenings(openings: readonly Opening[]): Promise<void>;
    /** Adds what was played before signing in. The groups already here win; a goal or color picked since is newer. */
    join(guest: Saved): Promise<void>;
    /** Removes what was moved elsewhere. Whatever another tab saved since it was loaded stays. */
    forget(moved: Saved): Promise<void>;
    /** The runs the cloud hasn't confirmed. */
    unsent(): Promise<Run[]>;
    unsentEntries(): Promise<Entry[]>;
    mark(): Promise<CloudMark | null>;
    /**
     * Keeps what is in the cloud, along with how far that brings this device. An entry from there takes the place of
     * this device's own under the same name.
     */
    confirm(from: { runs?: readonly Run[]; entries?: readonly Entry[] }, mark: CloudMark): Promise<void>;
}

const VERSION = 3;
const RUNS = "runs";
const DRAFTS = "drafts";
/** The ids of runs the cloud hasn't confirmed. */
const UNSENT = "unsent";
const ENTRIES = "entries";
/** The ids of entries the cloud hasn't confirmed. */
const UNSENT_ENTRIES = "unsentEntries";
/** One record for each kind of setting, under its own name. */
const SETTINGS = "settings";
const PLANS: SettingName = "plans";
const PREFS: SettingName = "prefs";
const MARK = "mark";
const OPENINGS = "openings";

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

            if (oldVersion < 2) {
                db.createObjectStore(UNSENT);
            }

            db.createObjectStore(ENTRIES, { keyPath: "id" });
            db.createObjectStore(UNSENT_ENTRIES);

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

/** Adds one unless its name is taken, and tells which of the two stands. */
function addEntry(tx: IDBTransaction, entry: Entry, tell?: (standing: Entry) => void): void {
    const entries = tx.objectStore(ENTRIES);
    const saved: IDBRequest<Entry | undefined> = entries.get(entry.id);
    saved.onsuccess = () => {
        if (!saved.result) {
            entries.put(entry);
            tx.objectStore(UNSENT_ENTRIES).put(true, entry.id);
        }

        tell?.(saved.result ?? entry);
    };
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

    /** Changes one setting from what is saved now, in the change that `tx` is. */
    const edit = <T>(tx: IDBTransaction, name: SettingName, first: T, make: (saved: T) => T): void => {
        const settings = tx.objectStore(SETTINGS);
        const saved: IDBRequest<T | undefined> = settings.get(name);
        saved.onsuccess = () => {
            settings.put(make(saved.result ?? first), name);
        };
    };

    const changeSetting = async <T>(name: SettingName, first: T, make: (saved: T) => T): Promise<T> => {
        let changed = first;

        await change([SETTINGS], (tx) =>
            edit(tx, name, first, (saved) => {
                changed = make(saved);

                return changed;
            }),
        );

        return changed;
    };

    return {
        async load() {
            const tx = (await database()).transaction([RUNS, DRAFTS, SETTINGS, ENTRIES]);
            const [runs, drafts, plans, prefs, entries, openings] = await Promise.all([
                result<Run[]>(tx.objectStore(RUNS).getAll()),
                result<Session[]>(tx.objectStore(DRAFTS).getAll()),
                result<SharedPlans | undefined>(tx.objectStore(SETTINGS).get(PLANS)),
                result<SharedPrefs | undefined>(tx.objectStore(SETTINGS).get(PREFS)),
                result<Entry[]>(tx.objectStore(ENTRIES).getAll()),
                result<Opening[] | undefined>(tx.objectStore(SETTINGS).get(OPENINGS)),
            ]);

            return {
                runs: runs.map(complete),
                drafts,
                plans: plans ?? NO_PLANS,
                prefs: completePrefs(prefs ?? NO_PREFS),
                entries,
                openings: openings ?? [],
            };
        },

        saveDraft: (session) => change([DRAFTS], (tx) => tx.objectStore(DRAFTS).put(session)),

        dropDraft: (id) => change([DRAFTS], (tx) => tx.objectStore(DRAFTS).delete(id)),

        saveRun: (run) =>
            change([RUNS, DRAFTS, UNSENT], (tx) => {
                tx.objectStore(RUNS).put(run);
                tx.objectStore(UNSENT).put(true, run.id);
                tx.objectStore(DRAFTS).delete(run.id);
            }),

        changePlans: (make) => changeSetting(PLANS, NO_PLANS, make),

        changePrefs: (make) => changeSetting(PREFS, NO_PREFS, (saved) => make(completePrefs(saved))),

        async addEntries(entries) {
            const standing: Entry[] = [];

            await change([ENTRIES, UNSENT_ENTRIES], (tx) => {
                for (const entry of entries) {
                    addEntry(tx, entry, (one) => standing.push(one));
                }
            });

            return standing;
        },

        async addOne(make) {
            let added: Entry | null = null;

            await change([ENTRIES, UNSENT_ENTRIES], (tx) => {
                const saved: IDBRequest<Entry[]> = tx.objectStore(ENTRIES).getAll();
                saved.onsuccess = () => {
                    const entry = make(saved.result);

                    if (entry && !saved.result.some(({ id }) => id === entry.id)) {
                        addEntry(tx, entry);
                        added = entry;
                    }
                };
            });

            return added;
        },

        keepOpenings: (openings) =>
            change([SETTINGS], (tx) => tx.objectStore(SETTINGS).put(openings, OPENINGS)),

        join: (guest) =>
            change([RUNS, DRAFTS, UNSENT, SETTINGS, ENTRIES, UNSENT_ENTRIES], (tx) => {
                for (const draft of guest.drafts) {
                    tx.objectStore(DRAFTS).put(draft);
                }

                for (const run of guest.runs) {
                    tx.objectStore(RUNS).put(run);
                    tx.objectStore(UNSENT).put(true, run.id);
                }

                for (const entry of guest.entries) {
                    addEntry(tx, entry);
                }

                edit(tx, PLANS, NO_PLANS, (mine) => ({
                    ...mine,
                    plans: { ...guest.plans.plans, ...mine.plans },
                }));
                edit(tx, PREFS, NO_PREFS, (saved) => {
                    const mine = completePrefs(saved);

                    return { ...mine, prefs: meetPrefs(guest.prefs, mine.prefs).prefs };
                });
            }),
        forget: (moved) =>
            change([RUNS, DRAFTS, UNSENT, SETTINGS, ENTRIES, UNSENT_ENTRIES], (tx) => {
                for (const { id } of moved.runs) {
                    tx.objectStore(RUNS).delete(id);
                    tx.objectStore(UNSENT).delete(id);
                }

                for (const { id } of moved.drafts) {
                    tx.objectStore(DRAFTS).delete(id);
                }

                for (const { id } of moved.entries) {
                    tx.objectStore(ENTRIES).delete(id);
                    tx.objectStore(UNSENT_ENTRIES).delete(id);
                }

                tx.objectStore(SETTINGS).clear();
            }),

        async unsent() {
            const tx = (await database()).transaction([RUNS, UNSENT]);
            const ids = await result(tx.objectStore(UNSENT).getAllKeys());
            const runs = await Promise.all(
                ids.map((id) => result<Run | undefined>(tx.objectStore(RUNS).get(id))),
            );

            return runs.filter((run) => run !== undefined).map(complete);
        },

        async unsentEntries() {
            const tx = (await database()).transaction([ENTRIES, UNSENT_ENTRIES]);
            const ids = await result(tx.objectStore(UNSENT_ENTRIES).getAllKeys());
            const entries = await Promise.all(
                ids.map((id) => result<Entry | undefined>(tx.objectStore(ENTRIES).get(id))),
            );

            return entries.filter((entry) => entry !== undefined);
        },

        async mark() {
            const tx = (await database()).transaction([SETTINGS]);

            return (await result<CloudMark | undefined>(tx.objectStore(SETTINGS).get(MARK))) ?? null;
        },

        confirm: ({ runs = [], entries = [] }, mark) =>
            change([RUNS, UNSENT, SETTINGS, ENTRIES, UNSENT_ENTRIES], (tx) => {
                for (const run of runs) {
                    tx.objectStore(RUNS).put(run);
                    tx.objectStore(UNSENT).delete(run.id);
                }

                for (const entry of entries) {
                    tx.objectStore(ENTRIES).put(entry);
                    tx.objectStore(UNSENT_ENTRIES).delete(entry.id);
                }

                tx.objectStore(SETTINGS).put(mark, MARK);
            }),
    };
}
