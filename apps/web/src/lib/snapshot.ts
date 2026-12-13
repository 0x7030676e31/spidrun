import { decodeRun, encodeRun, type Profile, type RunRecord, sanitizeProfile } from "@spidrun/core";

import { readString, removeKey, writeString } from "./storage";

const SNAPSHOT_KEY = "spidrun:snapshot";

/** The last data the listeners delivered, shown at launch until they deliver again. */
export interface Snapshot {
    uid: string;
    runs: RunRecord[];
    profile: Profile;
}

export function saveSnapshot(uid: string, runs: readonly RunRecord[], profile: Profile): void {
    writeString(SNAPSHOT_KEY, JSON.stringify({ uid, runs: runs.map(encodeRun), profile }));
}

export function clearSnapshot(): void {
    removeKey(SNAPSHOT_KEY);
}

function decodeAll(encoded: unknown): RunRecord[] {
    if (!Array.isArray(encoded)) {
        return [];
    }

    return encoded.flatMap((entry) => {
        try {
            return typeof entry === "string" ? [decodeRun(entry)] : [];
        } catch {
            return [];
        }
    });
}

/** Without a uid, whichever user's snapshot is stored; null when it's missing, damaged or someone else's. */
export function loadSnapshot(uid?: string): Snapshot | null {
    const raw = readString(SNAPSHOT_KEY);

    if (raw === null) {
        return null;
    }

    try {
        const parsed: unknown = JSON.parse(raw);

        if (
            typeof parsed !== "object" ||
            parsed === null ||
            !("uid" in parsed) ||
            typeof parsed.uid !== "string"
        ) {
            return null;
        }

        if (uid !== undefined && parsed.uid !== uid) {
            return null;
        }

        const runs = "runs" in parsed ? decodeAll(parsed.runs) : [];
        const profile = sanitizeProfile("profile" in parsed ? parsed.profile : undefined);

        return { uid: parsed.uid, runs, profile };
    } catch {
        return null;
    }
}
