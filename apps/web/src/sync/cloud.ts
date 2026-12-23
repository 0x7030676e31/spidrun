import type { Run } from "@spidrun/core";

import type { SettingName } from "../account/store";

/** What the cloud took in since some moment. */
export interface Changes {
    runs: Run[];
    /** Roughly how many bytes each document that was read holds. */
    sizes: Record<string, number>;
    /** Those that changed, as they are written there. */
    settings: Partial<Record<SettingName, { value: string; rev: number }>>;
    /** The moment up to which this is complete, by the cloud's own clock. */
    until: number;
}

/** One player's account in the cloud. Every call fails with a `CloudError`, at once when there's no connection. */
export interface Cloud {
    /** Makes the account if there is none, after clearing what a deleted one left behind. */
    open(): Promise<void>;
    exists(): Promise<boolean>;
    changes(since: number): Promise<Changes>;
    /** Adds runs to a document. Those already there stay as they are. */
    addRuns(part: string, runs: readonly Run[]): Promise<void>;
    /** Replaces a setting, or answers false when another device changed it first. */
    putSetting(name: SettingName, value: string, rev: number): Promise<boolean>;
    /** Deletes the account and everything in it. */
    erase(): Promise<void>;
}

/**
 * `away`: no answer, so trying again later is all there is to do. `refused`: the cloud said no.
 * `locked`: the player has to sign in again first.
 */
export class CloudError extends Error {
    constructor(
        readonly kind: "away" | "refused" | "locked",
        cause: unknown,
    ) {
        super(`the cloud didn't do it: ${kind}`, { cause });
    }
}
