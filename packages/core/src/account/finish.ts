import { goalOn } from "../days/goal";
import { paid } from "../progression/earning";
import type { Session } from "../session/session";
import type { DayKey } from "../util/day";
import { type Overview, overview } from "./overview";
import { isRanked, type Run } from "./run";

export interface Finish {
    /** The one thing to save. */
    run: Run;
    before: Overview;
    after: Overview;
}

/**
 * Turns an ended session of any mode into the run to save and what it changed. This is the only way a run is made.
 * Null when there is nothing to save: no digit was typed, or this session is saved already.
 */
export function finishSession(
    runs: readonly Run[],
    session: Session,
    when: { day: DayKey; at: number },
): Finish | null {
    if (session.endedAt === null) {
        throw new Error("the session is still going");
    }

    const digits = session.reached - session.from + 1;

    if (digits <= 0 || runs.some((run) => run.id === session.id)) {
        return null;
    }

    const run: Run = {
        id: session.id,
        mode: session.mode,
        ...when,
        from: session.from,
        to: session.reached,
        ms: session.timed && session.startedAt !== null ? session.endedAt - session.startedAt : null,
        slips: session.slips,
        splits: session.splits,
        goal: isRanked(session.mode) ? goalOn(runs, when.day) : null,
        ...paid(session.mode, digits),
    };

    return { run, before: overview(runs, when.day), after: overview([...runs, run], when.day) };
}
