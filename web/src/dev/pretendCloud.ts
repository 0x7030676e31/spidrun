import type { Entry, Run } from "@spidrun/core";

import type { SettingName } from "../account/store";
import { type Cloud, CloudError } from "../sync/cloud";
import { sizeOfRun } from "../sync/parts";

/** What several devices share in a test or in the dev build. It behaves like the real cloud and its rules. */
export interface Shared {
    /** Each run with the document it is in and when it came. */
    runs: Map<string, { run: Run; part: string; at: number }>;
    settings: Partial<Record<SettingName, { value: string; rev: number; at: number }>>;
    ledger: Entry[];
    account: "none" | "there" | "deleted";
    clock: number;
    /** How many calls got an answer. */
    calls: number;
}

export interface PretendCloud extends Cloud {
    /** Whether this device can reach it, and what it says then. */
    mood: "fine" | "away" | "refused" | "locked";
}

export function sharedCloud(): Shared {
    return { runs: new Map(), settings: {}, ledger: [], account: "none", clock: 0, calls: 0 };
}

export function pretendCloud(shared: Shared): PretendCloud {
    const answer = async (cloud: PretendCloud): Promise<void> => {
        await Promise.resolve();

        if (cloud.mood !== "fine") {
            throw new CloudError(cloud.mood, "pretending");
        }

        shared.calls++;
        shared.clock++;
    };

    const written = async (cloud: PretendCloud): Promise<void> => {
        await answer(cloud);

        if (shared.account !== "there") {
            throw new CloudError("refused", "no account");
        }
    };

    return {
        mood: "fine",

        async open() {
            await answer(this);
            shared.account = "there";
        },

        async exists() {
            await answer(this);

            return shared.account === "there";
        },

        async changes(since, ledger) {
            await answer(this);
            const fresh = [...shared.runs.values()].filter(({ at }) => at > since);
            const settings = Object.entries(shared.settings).filter(([, { at }]) => at > since);
            const parts = new Set(fresh.map(({ part }) => part));
            const all = [...shared.runs.values()].filter(({ part }) => parts.has(part));

            return {
                runs: structuredClone(all.map(({ run }) => run)),
                sizes: Object.fromEntries(
                    [...parts].map((name) => [
                        name,
                        all.reduce((sum, { run, part }) => sum + (part === name ? sizeOfRun(run) : 0), 0),
                    ]),
                ),
                settings: Object.fromEntries(settings),
                entries: structuredClone(shared.ledger.slice(ledger)),
                ledger: shared.ledger.length,
                until: Math.max(since, ...fresh.map(({ at }) => at), ...settings.map(([, { at }]) => at)),
            };
        },

        async addRuns(part, runs) {
            await written(this);

            for (const run of runs) {
                if (!shared.runs.has(run.id)) {
                    shared.runs.set(run.id, { run: structuredClone(run), part, at: shared.clock });
                }
            }
        },

        async putSetting(name, value, rev) {
            await written(this);

            if ((shared.settings[name]?.rev ?? 0) !== rev - 1) {
                return false;
            }

            shared.settings[name] = { value, rev, at: shared.clock };

            return true;
        },

        async addEntry(entry, nth) {
            await written(this);

            if (shared.ledger.length !== nth - 1 || shared.ledger.some(({ id }) => id === entry.id)) {
                return false;
            }

            shared.ledger.push(structuredClone(entry));

            return true;
        },

        async erase() {
            await answer(this);
            shared.account = "deleted";
            shared.runs.clear();
            shared.settings = {};
            shared.ledger = [];
        },
    };
}
