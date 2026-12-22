import {
    type Activity,
    CHECKPOINT_EVERY,
    CHUNK,
    CHUNKS,
    chunkOf,
    isRanked,
    nextUp,
    type Plans,
    planFor,
    ranOut,
    type Session,
} from "@spidrun/core";

import type { Outcome } from "../../account/account";
import { count } from "../../lib/format";
import { digitsOf } from "../../lib/words";
import type { RhoMood } from "../../ui/rhoArt";

export interface Action {
    label: string;
    activity?: Activity;
}

export interface ResultProps {
    outcome: Outcome;
    unsaved: boolean;
    onSaveAgain: () => void;
    onStart: (activity: Activity) => void;
    onDone: () => void;
}

export interface TallyWords {
    /** The digits typed, and where in pi they start. */
    digits: number;
    from: number;
    title: string;
    text: string;
    isGreat: boolean;
    actions: readonly Action[];
}

export interface PageWords {
    title: string;
    text: string;
    /** Smaller, under the text. */
    note?: string;
    actions: readonly Action[];
}

/**
 * What follows a session:
 * - `back`: straight to where it was started.
 * - `stay`: a perfect pass that slipped; the run's own screen says so.
 * - `tally`: a count of digits.
 * - `page`: Rho and a few words.
 * - `offer`: the chunk that is ready for its perfect pass.
 * - `medal`: a chunk was learned.
 */
export type Ending =
    | { kind: "back" }
    | { kind: "stay" }
    | ({ kind: "tally" } & TallyWords)
    | ({ kind: "page"; mood: RhoMood } & PageWords)
    | ({ kind: "offer"; chunk: number } & PageWords)
    | { kind: "medal"; chunk: number; text: string };

const DONE: readonly Action[] = [{ label: "Continue" }];

function afterRanked({ session, before, after }: Outcome): Ending {
    const { mode, reached } = session;
    const kind = mode === "mercy" ? "mercy" : "ranked";
    const best = before.best[kind];
    const isBest = after.best[kind] > best;
    const rest = isBest
        ? best > 0
            ? `${count(reached - best)} more than before.`
            : "Your first one counts."
        : best > 0
          ? `Your best${kind === "mercy" ? " in No Mercy" : ""} is ${count(best)}.`
          : "";

    return {
        kind: "tally",
        digits: reached,
        from: 1,
        isGreat: isBest,
        title: isBest ? "New best!" : reached === 1 ? "digit" : "digits",
        text: `${ranOut(session) ? "Time ran out. " : ""}${rest}`,
        actions: [{ label: "Play again", activity: { mode: kind } }, { label: "Done" }],
    };
}

function afterFree({ from, reached, aim }: Session): Ending {
    const digits = reached - from + 1;
    const past = aim === undefined ? 0 : reached - aim;
    const isThere = aim !== undefined && past >= 0;
    const lines = [
        from > 1 ? `From ${count(from)} to ${count(reached)}.` : "",
        past > 0 ? `${count(past)} past your goal.` : past < 0 ? `${count(-past)} short of your goal.` : "",
    ];

    return {
        kind: "tally",
        digits,
        from,
        isGreat: isThere,
        title: isThere ? "Goal reached!" : digits === 1 ? "digit" : "digits",
        text: lines.filter(Boolean).join(" "),
        actions: [
            { label: "Done" },
            { label: "Go again", activity: { mode: "free", after: from - 1, aim: aim ?? null } },
        ],
    };
}

function afterShowing({ session, run, after }: Outcome): Ending {
    const learned = run?.learned.length ?? 0;

    if (learned > 0) {
        return {
            kind: "tally",
            digits: learned * CHUNK,
            from: 1,
            isGreat: true,
            title: "digits learned already!",
            text: "You can skip right past them.",
            actions: [{ label: "See your path" }],
        };
    }

    return {
        kind: "tally",
        digits: session.reached,
        from: 1,
        isGreat: false,
        title: session.reached === 1 ? "digit" : "digits",
        text:
            session.reached >= CHUNK
                ? "A good start. You know these already."
                : "A good start. The first chunk will go quickly.",
        actions: [{ label: after.learning.learned > 0 ? "Continue" : "See your path" }],
    };
}

function offer(chunk: number, furthest: number, isAgain: boolean): Ending {
    const activity: Activity = { mode: "pass", chunk };

    return isAgain
        ? {
              kind: "offer",
              chunk,
              title: "Ready for all 100?",
              text: `You've been over the part that slipped.${furthest > 0 ? ` Your best is ${furthest}.` : ""}`,
              actions: [{ label: "Try again", activity }, { label: "Later" }],
          }
        : {
              kind: "offer",
              chunk,
              title: "The perfect pass",
              text: `Type all 100 digits of chunk ${count(chunk)} from memory, and it's learned.`,
              note: "Take your time. One slip ends it, and you can try again right away.",
              actions: [{ label: "Try it now", activity }, { label: "Later" }],
          };
}

function afterLesson(outcome: Outcome, plans: Plans): Ending {
    const { session, after } = outcome;
    const { lesson } = session;

    if (!session.complete) {
        return { kind: "back" };
    }

    if (!lesson) {
        const chunk = chunkOf(session.from);
        const isReady = nextUp(after.learning, plans).kind === "pass" && chunk === after.learning.learned + 1;

        return isReady
            ? offer(chunk, after.learning.furthest, true)
            : { kind: "page", mood: "cheer", title: "Practice done!", text: "", actions: DONE };
    }

    const { chunk, section } = lesson;
    const next = nextUp(after.learning, plans);

    if (next.kind === "pass" && next.chunk === chunk) {
        return offer(chunk, 0, false);
    }

    const left = planFor(plans, chunk).length - section - 1;

    return {
        kind: "page",
        mood: "cheer",
        title: `Section ${section + 1} done!`,
        text: `${left} more to learn chunk ${count(chunk)}.`,
        actions: DONE,
    };
}

function afterCheckpoint({ session, run }: Outcome): Ending {
    const again = session.steps.map((step) => chunkOf(step.from));
    const index = Math.floor((Math.min(...again) - 1) / CHECKPOINT_EVERY);
    const digits = CHECKPOINT_EVERY * CHUNK;

    if (session.complete) {
        const isFirst = (run?.checkpoints.length ?? 0) > 0;
        const from = (isFirst ? index + 1 : index) * digits + 1;
        const range = digitsOf([from, from + digits - 1]);
        const isLast = from > CHUNKS * CHUNK;

        return {
            kind: "page",
            mood: "cheer",
            title: isFirst ? "Checkpoint passed!" : "Passed again!",
            text: isLast
                ? "That's every digit there is here."
                : isFirst
                  ? `${range} are open.`
                  : `${range} still hold.`,
            actions: DONE,
        };
    }

    if (session.lives !== 0) {
        return { kind: "back" };
    }

    const chunk = chunkOf(session.slips.at(-1) ?? session.from);

    return {
        kind: "page",
        mood: "thinking",
        title: "So close!",
        text: `Chunk ${count(chunk)} slipped. A little practice and you'll have it.`,
        actions: [
            { label: "Try again", activity: { mode: "checkpoint", index } },
            { label: `Practice chunk ${count(chunk)}`, activity: { mode: "practice", chunk } },
            { label: "Not now" },
        ],
    };
}

export function endingOf(outcome: Outcome, plans: Plans): Ending {
    const { session, run } = outcome;
    const learned = run?.learned[0];

    if (isRanked(session.mode)) {
        return afterRanked(outcome);
    }

    switch (session.mode) {
        case "learn":
            return afterLesson(outcome, plans);
        case "place":
            return afterShowing(outcome);
        case "checkpoint":
            return afterCheckpoint(outcome);
        case "pass":
            return learned !== undefined
                ? {
                      kind: "medal",
                      chunk: learned,
                      text: `A perfect pass. Chunk ${count(learned)} is learned.`,
                  }
                : { kind: session.lives === 0 ? "stay" : "back" };
        default:
            if (learned === undefined && session.to === null) {
                return afterFree(session);
            }

            return learned !== undefined
                ? {
                      kind: "medal",
                      chunk: learned,
                      text: `No slips and no Peek, so chunk ${count(learned)} is learned.`,
                  }
                : {
                      kind: "page",
                      mood: session.complete ? "cheer" : "happy",
                      title: session.complete ? "Practice done!" : "Good start",
                      text: `${count(session.reached - session.from + 1)} digits of chunk ${count(chunkOf(session.from))}.`,
                      actions: DONE,
                  };
    }
}
