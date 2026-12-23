import type { SyncState } from "../sync/sync";
import { count } from "./format";

export interface SyncWords {
    title: string;
    text: string;
    /** `wait` sorts itself out; `fail` needs the player. Null when there is nothing to tell. */
    trouble: "wait" | "fail" | null;
}

export const sessions = (n: number): string => `${count(n)} ${n === 1 ? "session" : "sessions"}`;

/** What to say about the copy in the account. */
export function syncWords(state: SyncState, unsent: number): SyncWords {
    if (state === "locked") {
        return {
            title: "Sign in again",
            text: "Until then, new sessions are only on this device.",
            trouble: "fail",
        };
    }

    if (unsent === 0) {
        return { title: "All saved", text: "Everything you've played is in your account.", trouble: null };
    }

    const text = "Safe on this device until then.";

    switch (state) {
        case "waiting":
            return {
                title: `${sessions(unsent)} ${unsent === 1 ? "waits" : "wait"} for a connection`,
                text,
                trouble: "wait",
            };
        case "refused":
            return {
                title: `${sessions(unsent)} couldn't be saved to your account`,
                text: "Safe on this device. It tries again by itself.",
                trouble: "fail",
            };
        default:
            return { title: `Saving ${sessions(unsent)}`, text, trouble: null };
    }
}
