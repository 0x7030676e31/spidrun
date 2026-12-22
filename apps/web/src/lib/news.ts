import type { Outcome } from "../account/account";

/** What the session just put away changed on the path, for the screen that comes next to show once. */
export interface News {
    /** Chunks learned, in order. */
    learned: readonly number[];
    /** Where the player stood before. */
    before: Outcome["before"]["learning"];
    /** A section was finished. */
    section: boolean;
}

export function newsOf({ run, before }: Outcome): News | null {
    if (!run) {
        return null;
    }

    const news = { learned: run.learned, before: before.learning, section: run.bonus.length > 0 };

    return news.learned.length + run.checkpoints.length > 0 || news.section ? news : null;
}
