import { meetPlans, PACK_FORMAT, plansToSend } from "@spidrun/core";
import { type Accessor, createSignal } from "solid-js";

import type { News } from "../account/live";
import type { CloudMark, Store } from "../account/store";
import { type Cloud, CloudError } from "./cloud";
import { partsFor } from "./parts";

/**
 * `saved`: the cloud has everything. `waiting`: something is only on this device until there's a connection.
 * `refused`: the cloud won't take it. `gone`: the account was deleted, from here or another device.
 */
export type SyncState = "saved" | "sending" | "waiting" | "refused" | "gone";

export interface Sync {
    state: Accessor<SyncState>;
    /** How many finished sessions are only on this device. */
    unsent: Accessor<number>;
    /** Sends what the cloud doesn't have. */
    send(): Promise<void>;
    /** Reads what other devices did, then sends. */
    refresh(): Promise<void>;
    stop(): void;
}

export interface SyncSetup {
    store: Store;
    cloud: Cloud;
    receive: (news: News) => void;
}

/** The first wait before trying again, in milliseconds. It doubles each time up to the last. */
const FIRST_WAIT = 5000;
const LAST_WAIT = 300_000;
/** Two devices changing groups at once settle after a round or two. */
const ROUNDS = 5;

const NOTHING_SEEN: CloudMark = { format: PACK_FORMAT, since: 0, sizes: {}, plansRev: 0 };

type Task = "send" | "refresh";

/** Keeps this device and the account in the cloud the same. The screens never wait for it. */
export function openSync({ store, cloud, receive }: SyncSetup): Sync {
    const [state, setState] = createSignal<SyncState>("saved");
    const [unsent, setUnsent] = createSignal(0);
    let next: Task | null = null;
    let working: Promise<void> | null = null;
    let looked = false;
    let stopped = false;
    let fails = 0;
    let alarm: ReturnType<typeof setTimeout> | undefined;

    /** Reads what is new and keeps it. */
    const pull = async (): Promise<void> => {
        const kept = await store.mark();
        const seen = kept?.format === PACK_FORMAT ? kept : NOTHING_SEEN;
        const { runs, sizes, plans, until } = await cloud.changes(seen.since);
        let plansRev = seen.plansRev;

        if (plans && plans.rev !== plansRev) {
            const met = await store.changePlans((mine) => meetPlans(mine, plans.plans));
            plansRev = plans.rev;
            receive({ plans: met });
        }

        await store.confirm(runs, {
            format: PACK_FORMAT,
            since: until,
            sizes: { ...seen.sizes, ...sizes },
            plansRev,
        });

        if (runs.length > 0) {
            receive({ runs });
        }
    };

    const sendRuns = async (): Promise<void> => {
        const mark = (await store.mark()) ?? NOTHING_SEEN;
        let sizes = mark.sizes;

        for (const { name, runs, size } of partsFor(await store.unsent(), sizes)) {
            await cloud.addRuns(name, runs);
            sizes = { ...sizes, [name]: size };
            await store.confirm(runs, { ...mark, sizes });
        }
    };

    const sendPlans = async (): Promise<void> => {
        for (let round = 0; round < ROUNDS; round++) {
            const plans = plansToSend((await store.load()).plans);
            const mark = (await store.mark()) ?? NOTHING_SEEN;

            if (plans === null) {
                return;
            }

            if (await cloud.putPlans(plans, mark.plansRev + 1)) {
                await store.changePlans((mine) => ({ ...mine, known: plans }));
                await store.confirm([], { ...mark, plansRev: mark.plansRev + 1 });
            } else {
                await pull();
            }
        }
    };

    /** Makes the account the first time. Later on, false when it isn't there any more. */
    const find = async (): Promise<boolean> => {
        if ((await store.mark()) === null) {
            await cloud.open();
        } else if (!(await cloud.exists())) {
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
        await sendPlans();

        return "saved";
    };

    const failed = async (error: unknown): Promise<SyncState> => {
        if (!(error instanceof CloudError)) {
            console.warn("could not sync", error);
            return "refused";
        }

        if (error.kind === "away") {
            return "waiting";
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
            setState("sending");
            const ended = await once(task).catch(failed);
            await count();

            if (stopped) {
                return;
            }

            setState(ended);
            fails = ended === "saved" ? 0 : fails + 1;

            if (ended === "gone") {
                stop();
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

    const stop = (): void => {
        stopped = true;
        clearTimeout(alarm);
    };

    return { state, unsent, send: () => ask("send"), refresh: () => ask("refresh"), stop };
}
