import { type Entry, PACK_FORMAT } from "@spidrun/core";
import { type Accessor, createSignal } from "solid-js";

import type { News } from "../account/live";
import type { CloudMark, SettingName, Store } from "../account/store";
import { log } from "../lib/log";
import { type Cloud, CloudError } from "./cloud";
import { partsFor } from "./parts";
import { SETTING_NAMES, SETTINGS } from "./settings";

/**
 * `saved`: the cloud has everything. `waiting`: something is only on this device until there's a connection.
 * `refused`: the cloud won't take it. `locked`: the player has to sign in again.
 * `gone`: the account was deleted, from here or another device.
 */
export type SyncState = "saved" | "sending" | "waiting" | "refused" | "locked" | "gone";

export interface Sync {
    state: Accessor<SyncState>;
    /** How many finished sessions are only on this device. */
    unsent: Accessor<number>;
    /** Sends what the cloud doesn't have. */
    send(): Promise<void>;
    /** Reads what other devices did, then sends. */
    refresh(): Promise<void>;
    /**
     * Adds an entry to the ledger that needs the cloud's word first. `make` is asked once everything the cloud has is
     * here, and says null when it isn't possible any more. Fails with a `CloudError` when there's no answer.
     */
    post(make: () => Entry | null): Promise<Entry | null>;
    stop(): void;
}

export interface SyncSetup {
    store: Store;
    cloud: Cloud;
    receive: (news: News) => void;
    /** Called once when the account turns out to be deleted. */
    onGone?: () => void;
}

/** The first wait before trying again, in milliseconds. It doubles each time up to the last. */
const FIRST_WAIT = 5000;
const LAST_WAIT = 300_000;
/** Two devices changing a setting at once settle after a round or two. */
const ROUNDS = 5;

class Stopped extends Error {}

const NOTHING_SEEN: CloudMark = { format: PACK_FORMAT, since: 0, sizes: {}, revs: {}, ledger: 0 };

type Task = "send" | "refresh";

/** An entry someone waits for. */
interface Wish {
    make: () => Entry | null;
    grant: (entry: Entry | null) => void;
    fail: (error: unknown) => void;
}

/** Keeps this device and the account in the cloud the same. The screens never wait for it. */
export function openSync({ store, cloud, receive, onGone }: SyncSetup): Sync {
    const [state, setState] = createSignal<SyncState>("saved");
    const [unsent, setUnsent] = createSignal(0);
    const wishes: Wish[] = [];
    let next: Task | null = null;
    let working: Promise<void> | null = null;
    let looked = false;
    let stopped = false;
    let fails = 0;
    let alarm: ReturnType<typeof setTimeout> | undefined;

    /** Waits for the cloud. Once stopped nothing more is written, as the record may be deleted already. */
    const from = async <T>(answer: Promise<T>): Promise<T> => {
        const value = await answer;

        if (stopped) {
            throw new Stopped();
        }

        return value;
    };

    /** Reads what is new and keeps it. */
    const pull = async (): Promise<void> => {
        const kept = await store.mark();
        const seen = kept?.format === PACK_FORMAT ? kept : NOTHING_SEEN;
        const { runs, sizes, settings, entries, ledger, until } = await from(
            cloud.changes(seen.since, seen.ledger ?? 0),
        );
        const revs = { ...seen.revs };

        for (const name of SETTING_NAMES) {
            const there = settings[name];

            if (there && there.rev !== revs[name]) {
                receive(await SETTINGS[name].meet(store, there.value));
                revs[name] = there.rev;
            }
        }

        await store.confirm(
            { runs, entries },
            { format: PACK_FORMAT, since: until, sizes: { ...seen.sizes, ...sizes }, revs, ledger },
        );

        if (runs.length > 0) {
            receive({ runs });
        }

        if (entries.length > 0) {
            receive({ entries });
        }
    };

    const sendRuns = async (): Promise<void> => {
        const mark = (await store.mark()) ?? NOTHING_SEEN;
        let sizes = mark.sizes;

        for (const { name, runs, size } of partsFor(await store.unsent(), sizes)) {
            await from(cloud.addRuns(name, runs));
            sizes = { ...sizes, [name]: size };
            await store.confirm({ runs }, { ...mark, sizes });
        }
    };

    const sendSetting = async (name: SettingName): Promise<void> => {
        for (let round = 0; round < ROUNDS; round++) {
            const value = SETTINGS[name].toSend(await store.load());
            const mark = (await store.mark()) ?? NOTHING_SEEN;
            const rev = (mark.revs[name] ?? 0) + 1;

            if (value === null) {
                return;
            }

            if (await from(cloud.putSetting(name, value, rev))) {
                await SETTINGS[name].sent(store, value);
                await store.confirm({}, { ...mark, revs: { ...mark.revs, [name]: rev } });
            } else {
                await pull();
            }
        }
    };

    /** True once the cloud took it. False after reading what this device was missing. */
    const addEntry = async (entry: Entry): Promise<boolean> => {
        const mark = (await store.mark()) ?? NOTHING_SEEN;
        const nth = (mark.ledger ?? 0) + 1;

        if (!(await from(cloud.addEntry(entry, nth)))) {
            await pull();
            return false;
        }

        await store.confirm({ entries: [entry] }, { ...mark, ledger: nth });

        return true;
    };

    const sendEntries = async (): Promise<void> => {
        // Each time either one entry less is waiting, or the cloud knew more than this device.
        for (let misses = 0; misses < ROUNDS; ) {
            const [entry] = await store.unsentEntries();

            if (!entry) {
                return;
            }

            misses += (await addEntry(entry)) ? 0 : 1;
        }
    };

    const grantWishes = async (): Promise<void> => {
        let misses = 0;

        for (let wish = wishes[0]; wish; wish = wishes[0]) {
            const entry = wish.make();

            if (entry && !(await addEntry(entry))) {
                misses++;

                if (misses === ROUNDS) {
                    throw new CloudError("refused", "the ledger never settled");
                }

                continue;
            }

            wishes.shift();

            if (entry) {
                receive({ entries: [entry] });
            }

            wish.grant(entry);
        }
    };

    /** Makes the account the first time. Later on, false when it isn't there any more. */
    const find = async (): Promise<boolean> => {
        if ((await store.mark()) === null) {
            await from(cloud.open());
        } else if (!(await from(cloud.exists()))) {
            return false;
        }

        looked = true;

        return true;
    };

    const once = async (task: Task): Promise<SyncState> => {
        const full = task === "refresh" || !looked;

        if (!looked && !(await find())) {
            return "gone";
        }

        if (full) {
            await pull();
        }

        await sendRuns();

        for (const name of SETTING_NAMES) {
            await sendSetting(name);
        }

        await sendEntries();
        await grantWishes();

        return "saved";
    };

    const failed = async (error: unknown): Promise<SyncState> => {
        if (error instanceof Stopped) {
            return "waiting";
        }

        if (!(error instanceof CloudError)) {
            console.warn("could not sync", error);
            return "refused";
        }

        if (error.kind !== "refused") {
            return error.kind === "away" ? "waiting" : "locked";
        }

        // An account deleted on another device refuses everything, so look before calling it a failure.
        looked = false;
        const there = await cloud.exists().catch(() => true);

        if (there) {
            console.warn("the cloud refused to sync", error.cause);
        }

        return there ? "refused" : "gone";
    };

    const count = async (): Promise<void> => {
        setUnsent((await store.unsent().catch(() => [])).length);
    };

    const work = async (): Promise<void> => {
        await count();

        while (next !== null && !stopped) {
            const task = next;
            next = null;
            const began = performance.now();
            setState("sending");
            const ended = await once(task).catch((error: unknown) => {
                // Whoever waits is told at once. Trying again later would surprise them.
                for (const wish of wishes.splice(0)) {
                    wish.fail(error);
                }

                return failed(error);
            });

            if (stopped) {
                return;
            }

            await count();

            setState(ended);
            log(
                "sync",
                () =>
                    `${task}: ${ended} after ${Math.round(performance.now() - began)} ms, ${unsent()} runs unsent`,
            );
            fails = ended === "saved" ? 0 : fails + 1;

            if (ended === "gone") {
                stop();
                onGone?.();
            } else if (ended !== "saved") {
                alarm = setTimeout(
                    () => void ask("refresh"),
                    Math.min(FIRST_WAIT * 2 ** (fails - 1), LAST_WAIT),
                );
            }
        }
    };

    /** One round at a time. What is asked for meanwhile is done in one more. */
    const ask = (task: Task): Promise<void> => {
        if (stopped) {
            return Promise.resolve();
        }

        clearTimeout(alarm);
        next = next === "refresh" ? next : task;
        working ??= work().finally(() => {
            working = null;
        });

        return working;
    };

    const post = (make: Wish["make"]): Promise<Entry | null> =>
        new Promise((grant, fail) => {
            if (stopped) {
                fail(new Stopped());
                return;
            }

            wishes.push({ make, grant, fail });
            void ask("send");
        });

    const stop = (): void => {
        stopped = true;
        clearTimeout(alarm);

        for (const wish of wishes.splice(0)) {
            wish.fail(new Stopped());
        }
    };

    return { state, unsent, send: () => ask("send"), refresh: () => ask("refresh"), post, stop };
}
