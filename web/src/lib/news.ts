import { raisedIn } from "@spidrun/core";

import type { Outcome } from "../account/account";

/** What the session just put away changed on the path, for the screen that comes next to show once. */
export interface News {
    /** Chunks learned, in order. */
    learned: readonly number[];
    /** Where the player stood before. */
    before: Outcome["before"]["learning"];
    /** A section was finished. */
    section: boolean;
    /** Chunks that got a better medal. */
    raised: readonly number[];
}

export function newsOf({ run, before, after }: Outcome): News | null {
    if (!run) {
        return null;
    }

    const news = {
        learned: run.learned,
        before: before.learning,
        section: run.bonus.length > 0,
        raised: raisedIn(before.medals, after.medals).map(({ chunk }) => chunk),
    };
    const moves = news.learned.length + run.checkpoints.length;

    return moves > 0 || news.section || news.raised.length > 0 ? news : null;
}
