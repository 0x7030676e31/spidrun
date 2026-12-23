import type { Plans, Run } from "@spidrun/core";

import { type Cloud, CloudError } from "../sync/cloud";
import { sizeOfRun } from "../sync/parts";

/** What several devices share in a test or in the dev build. It behaves like the real cloud and its rules. */
export interface Shared {
    /** Each run with the document it is in and when it came. */
    runs: Map<string, { run: Run; part: string; at: number }>;
    plans: { plans: Plans; rev: number; at: number } | null;
    account: "none" | "there" | "deleted";
    clock: number;
    /** How many calls got an answer. */
    calls: number;
}

export interface PretendCloud extends Cloud {
    /** Whether this device can reach it, and what it says then. */
    mood: "fine" | "away" | "refusing";
}

export function sharedCloud(): Shared {
    return { runs: new Map(), plans: null, account: "none", clock: 0, calls: 0 };
}

export function pretendCloud(shared: Shared): PretendCloud {
    const answer = async (cloud: PretendCloud): Promise<void> => {
        await Promise.resolve();

        if (cloud.mood !== "fine") {
            throw new CloudError(cloud.mood === "away" ? "away" : "refused", cloud.mood);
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

        async changes(since) {
            await answer(this);
            const fresh = [...shared.runs.values()].filter(({ at }) => at > since);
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
                plans: shared.plans && shared.plans.at > since ? structuredClone(shared.plans) : null,
                until: Math.max(since, shared.plans?.at ?? 0, ...fresh.map(({ at }) => at)),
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

        async putPlans(plans, rev) {
            await written(this);

            if ((shared.plans?.rev ?? 0) !== rev - 1) {
                return false;
            }

            shared.plans = { plans: structuredClone(plans), rev, at: shared.clock };

            return true;
        },

        async erase() {
            await answer(this);
            shared.account = "deleted";
            shared.runs.clear();
            shared.plans = null;
        },
    };
}
