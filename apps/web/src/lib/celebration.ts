import { type CalendarDay, type RunRecord, streakCelebration, yearWeeks } from "@spidrun/core";

import type { AppState } from "../state/AppState";
import { readString, writeString } from "./storage";

const CELEBRATED_KEY = "spidrun:celebrated";

export interface Celebration {
    streak: number;
    week: CalendarDay[];
}

/**
 * The streak celebration a finished run earns, or null; a celebration found is marked as played today.
 * Call before saving the run, so the streak and the week still stand as they were before it.
 */
export function celebrationFor(app: AppState, run: RunRecord, doneBefore: boolean): Celebration | null {
    const today = app.today();

    if (!streakCelebration({ doneBefore, run, today, celebrated: readString(CELEBRATED_KEY) })) {
        return null;
    }

    writeString(CELEBRATED_KEY, today);

    const weeks = yearWeeks(app.summaries(), app.streak().frozenDays, new Set(), today);

    // Today wasn't done yet, so the streak so far runs up to yesterday.
    return { streak: app.streak().current + 1, week: weeks.at(-1) ?? [] };
}
