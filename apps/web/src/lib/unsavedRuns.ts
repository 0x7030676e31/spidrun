import { encodeRun, type RunRecord } from "@spidrun/core";

import { readStringList, removeKey, writeStringList } from "./storage";

/** A JSON array of encoded runs that haven't reached Firestore's queue yet. */
export const UNSAVED_RUNS_KEY = "spidrun:unsavedRuns";

export function unsavedRuns(): string[] {
    return readStringList(UNSAVED_RUNS_KEY) ?? [];
}

export function stashUnsavedRun(record: RunRecord): void {
    const encoded = encodeRun(record);
    const stash = unsavedRuns();

    if (!stash.includes(encoded)) {
        writeStringList(UNSAVED_RUNS_KEY, [...stash, encoded]);
    }
}

/**
 * Hands the stash to `append` and drops those entries once it resolves. If it rejects the stash
 * stays for the next flush. Runs stashed meanwhile stay too. `append` must be idempotent.
 */
export async function flushUnsavedRuns(append: (encoded: string[]) => Promise<void>): Promise<void> {
    const flushing = unsavedRuns();

    if (flushing.length === 0) {
        return;
    }

    await append(flushing);

    const left = unsavedRuns().filter((entry) => !flushing.includes(entry));

    if (left.length === 0) {
        removeKey(UNSAVED_RUNS_KEY);
    } else {
        writeStringList(UNSAVED_RUNS_KEY, left);
    }
}
