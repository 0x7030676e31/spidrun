import { goalOn } from "../days/goal";
import { chunkOf, chunkSpan, type Plans, planFor, spanOf } from "../learning/plan";
import {
    CHECKPOINT_EVERY,
    checkpointDue,
    isClean,
    type Learning,
    learningOf,
    sectionsDone,
} from "../learning/progress";
import { paid } from "../progression/earning";
import { boostedBy, boostersOf } from "../rewards/boosters";
import { type Entry, ledgerOf } from "../rewards/ledger";
import { type Session, type Try, triesOf } from "../session/session";
import type { DayKey } from "../util/day";
import { covers, type Span, sizeOf, without } from "../util/span";
import { type Overview, overview } from "./overview";
import { isRanked, type Run } from "./run";

export interface Finish {
    /** The one thing to save. */
    run: Run;
    before: Overview;
    after: Overview;
}

/** What a session is judged against. */
export interface History {
    runs: readonly Run[];
    plans: Plans;
    entries?: readonly Entry[];
}

/** The parts of a try typed without help, and of those the parts without a slip. */
function evidence(tries: readonly Try[]): Pick<Run, "earned" | "clean" | "aided"> {
    const earned = tries.flatMap((one) => without([one.from, one.to], one.aided));
    const slips = tries.map((one) => one.slips.map((pos): Span => [pos, pos]));

    return {
        earned,
        clean: tries.flatMap((one, i) => without([one.from, one.to], [...one.aided, ...(slips[i] ?? [])])),
        aided: tries.flatMap((one) => one.aided.map(([from, to]): Span => [Math.max(from, one.from), to])),
    };
}

/** The chunks and checkpoints this session proves, one after another from where the player is. Runs prove none. */
function proven(
    before: Learning,
    session: Session,
    clean: readonly Span[],
    plans: Plans,
): Pick<Run, "learned" | "checkpoints"> {
    const { mode } = session;

    if (isRanked(mode)) {
        return { learned: [], checkpoints: [] };
    }

    const known = (span: Span): boolean =>
        mode === "place" ? covers([session.from, session.reached], span) : isClean(span, clean);
    const learned: number[] = [];
    const checkpoints: number[] = [];

    const passes = (index: number): boolean =>
        mode === "checkpoint"
            ? session.complete &&
              session.steps.some((step) => chunkOf(step.from) === index * CHECKPOINT_EVERY + 1)
            : known([
                  chunkSpan(index * CHECKPOINT_EVERY + 1)[0],
                  chunkSpan((index + 1) * CHECKPOINT_EVERY)[1],
              ]);

    const learns = (chunk: number): boolean =>
        known(chunkSpan(chunk)) &&
        (mode === "place" ||
            mode === "pass" ||
            (mode === "practice" && sectionsDone(planFor(plans, chunk), chunk, before.clean)));

    while (true) {
        const at = {
            learned: before.learned + learned.length,
            checkpoints: before.checkpoints + checkpoints.length,
        };

        if (checkpointDue(at)) {
            if (!passes(at.checkpoints)) {
                break;
            }

            checkpoints.push(at.checkpoints);
        } else {
            if (!learns(at.learned + 1)) {
                break;
            }

            learned.push(at.learned + 1);
        }
    }

    return { learned, checkpoints };
}

/** A lesson that finishes its section pays once more for its digits, but only for those that never got it. */
function sectionBonus(
    runs: readonly Run[],
    session: Session,
    before: Learning,
    clean: readonly Span[],
): Span[] {
    if (!session.lesson || !session.groups) {
        return [];
    }

    const section = spanOf(session.groups);
    const finished = !isClean(section, before.clean) && isClean(section, clean);

    return finished
        ? without(
              section,
              runs.flatMap((run) => run.bonus),
          )
        : [];
}

/**
 * Turns an ended session of any mode into the run to save and what it changed. This is the only way a run is made.
 * Null when there is nothing to save: no digit counted, or this session is saved already.
 */
export function finishSession(
    { runs, plans, entries }: History,
    session: Session,
    when: { day: DayKey; at: number },
): Finish | null {
    if (session.endedAt === null) {
        throw new Error("the session is still going");
    }

    const { earned, clean, aided } = evidence(triesOf(session));

    if (earned.length === 0 || runs.some((run) => run.id === session.id)) {
        return null;
    }

    const before = learningOf(runs);
    const bonus = sectionBonus(runs, session, before, clean);
    const total = (spans: readonly Span[]): number => spans.reduce((sum, span) => sum + sizeOf(span), 0);
    const { boosts = [], startedAt } = session;
    const pay = paid(session.mode, total(earned), { bonus: total(bonus), boosts });
    const lasted = startedAt === null ? 0 : session.endedAt - startedAt;

    const run: Run = {
        id: session.id,
        mode: session.mode,
        ...(session.input === "runway" ? { input: session.input } : {}),
        ...when,
        from: Math.min(...earned.map(([from]) => from)),
        to: Math.max(...earned.map(([, to]) => to)),
        ms: session.timed && session.startedAt !== null ? session.endedAt - session.startedAt : null,
        slips: session.slips,
        splits: session.splits,
        goal: isRanked(session.mode) ? goalOn(runs, when.day) : null,
        earned,
        clean,
        aided,
        bonus,
        ...proven(before, session, clean, plans),
        ...pay,
        ...(boosts.length > 0
            ? { boosted: boostedBy(boosts, lasted, boostersOf(runs, ledgerOf(entries ?? []))) }
            : {}),
    };

    return {
        run,
        before: overview(runs, when.day, entries),
        after: overview([...runs, run], when.day, entries),
    };
}
