import {
    type Activity,
    CHECKPOINT_EVERY,
    CHUNK,
    CHUNKS,
    type Challenge,
    chunkOf,
    digitsLearned,
    ITEMS,
    type Item,
    type ItemId,
    isGoodTry,
    isPrompt,
    isRanked,
    nextReview,
    nextUp,
    type Plans,
    type Raise,
    raisedIn,
    ranOut,
    retryable,
    rightFirst,
    roadFrom,
    type Session,
    type Span,
    sizeOf,
    spanOf,
    triesOf,
} from "@spidrun/core";

import type { Outcome } from "../../account/account";
import { count } from "../../lib/format";
import { type Reached, reachedIn } from "../../lib/trackLook";
import { digitsOf, whenOf } from "../../lib/words";
import type { RhoMood } from "../../ui/rhoArt";
import type { Shareable } from "../share/card";

export interface Action {
    label: string;
    activity?: Activity;
    /** Opens a picture of this to send. */
    shares?: Shareable;
    /** Does this and stays on the page. */
    does?: () => void;
}

export interface ResultProps {
    outcome: Outcome;
    unsaved: boolean;
    /** The first is the main one. Without an activity it goes on. */
    actions: readonly Action[];
    onSaveAgain: () => void;
    onStart: (activity: Activity) => void;
    onDone: () => void;
}

export interface TallyWords {
    digits: number;
    /** Where in pi they are, in the order they were typed. */
    spans: readonly Span[];
    title: string;
    text: string;
    isGreat: boolean;
    /** How Rho looks. By default he cheers when it is great and runs when it isn't. */
    mood?: RhoMood;
    /** The digit that would have come next, to tell what it was. */
    next?: number;
    actions: readonly Action[];
    /** What a picture of it shows. */
    shares?: Shareable;
}

export interface PageWords {
    title: string;
    text: string;
    actions: readonly Action[];
}

/**
 * What follows a session:
 * - `back`: straight to where it was started.
 * - `slip`: a perfect pass that slipped.
 * - `tally`: a count of digits.
 * - `page`: Rho and a few words.
 * - `offer`: the chunk that is ready for its perfect pass, and the lesson that got it there if it was one.
 * - `learned`: a chunk was learned.
 * - `checkpoint`: a thousand digits were proven for the first time.
 */
export type Ending =
    | { kind: "back" }
    | ({ kind: "slip"; position: number; furthest: number } & PageWords)
    | ({ kind: "tally" } & TallyWords)
    | ({ kind: "page"; mood: RhoMood } & PageWords)
    | { kind: "offer"; chunk: number; lesson: TallyWords | null; actions: readonly Action[] }
    | { kind: "learned"; chunk: number; text: string }
    | ({ kind: "checkpoint"; index: number } & PageWords);

/** One screen of a result. */
export type ResultPage =
    | Exclude<Ending, { kind: "back" }>
    | { kind: "reached"; steps: readonly Reached[] }
    /** `run` is how far a run got that fell short of the best one. */
    | { kind: "goal"; at: number; from: number; to: number; run?: number }
    | { kind: "level" }
    | { kind: "raises"; raises: readonly Raise[] }
    | { kind: "earned"; items: readonly ItemId[] }
    | { kind: "streak" }
    | { kind: "quests" };

export const NEXT: readonly Action[] = [{ label: "Continue" }];

/** Close enough to say so. */
const CLOSE = 0.8;
/** Enough known digits to make the first chunk quicker. */
const HEAD_START = 25;

/** A run against a friend's. */
function afterDare(dare: Challenge, digits: number, isBest: boolean): Pick<TallyWords, "title" | "text"> {
    const theirs = `${dare.by ? `@${dare.by}'s ` : ""}${count(dare.digits)}`;
    const more = digits - dare.digits;

    if (more > 0) {
        return { title: "You won!", text: `${count(more)} more than ${dare.by ? `@${dare.by}` : theirs}.` };
    }

    return {
        title:
            more === 0
                ? "A tie!"
                : isBest
                  ? "New best!"
                  : digits >= dare.digits * CLOSE
                    ? "So close!"
                    : digits === 1
                      ? "digit"
                      : "digits",
        text: more === 0 ? `Exactly ${theirs}.` : `${count(-more)} short of ${theirs}.`,
    };
}

function afterRanked({ session, before, after }: Outcome, dare: Challenge | null): Ending {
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

    const words = dare
        ? afterDare(dare, reached, isBest)
        : { title: isBest ? "New best!" : reached === 1 ? "digit" : "digits", text: rest };
    const isBeaten = dare !== null && reached > dare.digits;
    const shares: Shareable = { kind: "run", digits: reached, mode: kind, isBest };

    return {
        kind: "tally",
        digits: reached,
        spans: [[1, reached]],
        isGreat: isBest || isBeaten,
        title: words.title,
        text: `${ranOut(session) ? "Time ran out. " : ""}${words.text}`,
        // Someone who has just won or beaten their best reads one thing, not three.
        ...(isBest || isBeaten ? {} : { next: reached + 1 }),
        ...(kind === "mercy" && !isBest && !isBeaten ? { mood: "angry" } : {}),
        actions: [
            ...(isBeaten ? [{ label: "Send it back", shares }] : []),
            { label: dare && !isBeaten ? "Try again" : "Play again", activity: { mode: kind } },
            { label: "Done" },
        ],
        ...(reached > 0 ? { shares } : {}),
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
        spans: [[from, reached]],
        isGreat: isThere,
        title: isThere ? `${count(aim)} reached!` : digits === 1 ? "digit" : "digits",
        text: lines.filter(Boolean).join(" "),
        actions: [
            { label: "Done" },
            { label: "Go again", activity: { mode: "free", after: from - 1, aim: aim ?? null } },
        ],
    };
}

/** What was typed here and there in pi, as a count. */
function typedIn(session: Session): Pick<TallyWords, "digits" | "spans"> {
    const spans = triesOf(session).map(({ from, to }): Span => [from, to]);

    return { digits: spans.reduce((sum, span) => sum + sizeOf(span), 0), spans };
}

/** Left before the end: only what was typed, without a verdict. */
function leftEarly(session: Session): Ending {
    const typed = typedIn(session);

    return {
        kind: "tally",
        ...typed,
        isGreat: false,
        title: typed.digits === 1 ? "digit" : "digits",
        text: "",
        actions: NEXT,
    };
}

function afterSequence(session: Session): Ending {
    const asked = session.steps.length;
    const good = session.tries.filter(rightFirst).length;
    const missed = asked - good;
    const { sequence } = session;
    const text =
        missed === 0
            ? `${asked} of ${asked}, first try.`
            : sequence?.weak
              ? `${good === 0 ? "They" : missed === 1 ? "The other one" : `The other ${missed}`} will come up more often.`
              : "";

    return {
        kind: "tally",
        ...typedIn(session),
        isGreat: missed === 0,
        title: missed === 0 ? "All of them!" : `${good} of ${asked} first try`,
        text,
        actions: [
            ...(sequence
                ? [{ label: "Keep going", activity: { mode: "sequence", ...sequence } } as const]
                : []),
            { label: "Done" },
        ],
    };
}

const inDigits = (n: number): string => `${count(n)} ${n === 1 ? "digit" : "digits"}`;
const slipsIn = ({ slips }: Session): string =>
    `${slips.length} ${slips.length === 1 ? "mistake" : "mistakes"}`;

/** The places that went wrong, as far as they can be asked for on their own. */
const wrongIn = (session: Session): number[] =>
    retryable([...session.slips, ...session.tries.flatMap(({ aided }) => aided.map(([from]) => from))]);

function afterReview({ session, after }: Outcome): Ending {
    const chunk = chunkOf(session.steps[0]?.from ?? 1);
    const wrong = wrongIn(session);
    const isFlawless = session.tries.every(({ slips, aided }) => slips.length + aided.length === 0);
    const { recall, today } = after;
    const due = recall.chunks.find((one) => one.chunk === chunk)?.due;
    const next = nextReview(
        { ...recall, chunks: recall.chunks.filter((one) => one.chunk !== chunk) },
        today.day,
    );
    const another: Action = {
        label: "Another set",
        activity: { mode: "review", chunk: next?.chunk ?? chunk },
    };

    return {
        kind: "tally",
        ...typedIn(session),
        isGreat: isFlawless,
        title: isFlawless ? "Flawless!" : "Review done!",
        text: [
            session.slips.length > 0 ? `${slipsIn(session)}.` : "",
            due ? `Chunk ${count(chunk)} comes back ${whenOf(due, today.day)}.` : "",
        ]
            .filter(Boolean)
            .join(" "),
        actions:
            wrong.length > 0
                ? [
                      {
                          label: session.slips.length > 0 ? "Practice the mistakes" : "Practice those parts",
                          activity: { mode: "retry", positions: wrong },
                      },
                      another,
                      { label: "Done" },
                  ]
                : [{ label: "Done" }, another],
    };
}

function afterRetry(session: Session): Ending {
    const wrong = wrongIn(session);

    return {
        kind: "tally",
        ...typedIn(session),
        isGreat: wrong.length === 0,
        title:
            wrong.length === 0
                ? "Got them all!"
                : wrong.length < session.steps.length
                  ? "Better already"
                  : "Not yet",
        text:
            wrong.length === 0
                ? "Not one mistake this time."
                : session.slips.length > 0
                  ? `${slipsIn(session)} left.`
                  : "",
        actions: [
            ...(wrong.length > 0
                ? [{ label: "Again", activity: { mode: "retry", positions: wrong } } as const]
                : []),
            { label: "Done" },
        ],
    };
}

function afterShowing({ session, run, after }: Outcome): Ending {
    const learned = run?.learned.length ?? 0;

    if (learned > 0) {
        return {
            kind: "tally",
            digits: learned * CHUNK,
            spans: [[1, learned * CHUNK]],
            isGreat: true,
            title: "digits learned already!",
            text: "You can skip right past them.",
            actions: [{ label: "See your path" }],
        };
    }

    return {
        kind: "tally",
        digits: session.reached,
        spans: [[1, session.reached]],
        isGreat: false,
        title: session.reached === 1 ? "digit" : "digits",
        text:
            session.reached >= CHUNK
                ? "A good start. You know these already."
                : session.reached >= HEAD_START
                  ? "A good start. The first chunk will go quickly."
                  : "Your lessons start from the first digit.",
        actions: [{ label: after.learning.learned > 0 ? "Continue" : "See your path" }],
    };
}

/** `lesson` is about the last section, or null after going over a part that slipped. */
const offer = (chunk: number, lesson: TallyWords | null): Ending => ({
    kind: "offer",
    chunk,
    lesson,
    actions: [
        { label: lesson ? "Try it now" : "Try again", activity: { mode: "pass", chunk } },
        { label: "Later" },
    ],
});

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
            ? offer(chunk, null)
            : { kind: "page", mood: "cheer", title: "Practice done!", text: "", actions: NEXT };
    }

    const { chunk, section } = lesson;
    const [, last] = spanOf(session.groups ?? [[session.from, session.reached]]);
    const left = chunk * CHUNK - digitsLearned(after.learning, plans);
    const next = nextUp(after.learning, plans);
    const isLast = next.kind === "pass" && next.chunk === chunk;
    const words: TallyWords = {
        digits: last,
        spans: [[1, last]],
        isGreat: true,
        title: "digits of pi!",
        text: isLast
            ? `That was the last section of chunk ${count(chunk)}.`
            : `Section ${section + 1} done${left > 0 ? `, ${left} digits to go in chunk ${count(chunk)}` : ""}.`,
        actions: NEXT,
    };

    return isLast ? offer(chunk, words) : { kind: "tally", ...words };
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

        return isFirst
            ? {
                  kind: "checkpoint",
                  index,
                  title: "Checkpoint passed!",
                  text: isLast ? "That's every digit there is here." : `${range} are open.`,
                  actions: NEXT,
              }
            : {
                  kind: "page",
                  mood: "cheer",
                  title: "Passed again!",
                  text: `${range} still hold.`,
                  actions: NEXT,
              };
    }

    if (session.lives !== 0) {
        return { kind: "back" };
    }

    const chunk = chunkOf(session.slips.at(-1) ?? session.from);
    const asked = session.steps.reduce((sum, { from, to }) => sum + (to ?? from) - from + 1, 0);
    const { digits: typed } = typedIn(session);

    return {
        kind: "page",
        mood: "thinking",
        title: typed >= asked * CLOSE ? "So close!" : "Not this time",
        text: `The last mistake was in chunk ${count(chunk)}. A little practice and you'll have it.`,
        actions: [
            { label: "Try again", activity: { mode: "checkpoint", index } },
            { label: `Practice chunk ${count(chunk)}`, activity: { mode: "practice", chunk } },
            { label: "Not now" },
        ],
    };
}

function afterSlip({ session, before }: Outcome): Ending {
    const position = session.reached + 1;
    const right = position - session.from;
    const { furthest } = before.learning;

    return {
        kind: "slip",
        position,
        furthest,
        title: right > 0 ? `${right} of ${CHUNK}` : "Right at the start",
        text:
            furthest === 0
                ? "Your sections stay done."
                : right > furthest
                  ? "Your furthest yet."
                  : `Your best is ${furthest}.`,
        actions: [
            { label: "Try again", activity: { mode: "pass", chunk: chunkOf(session.from) } },
            { label: "Practice this group", activity: { mode: "mend", position } },
            { label: "Not now" },
        ],
    };
}

/** `dare` is the friend's challenge the run was about, if there was one. */
export function endingOf(outcome: Outcome, plans: Plans, dare: Challenge | null = null): Ending {
    const { session, run } = outcome;
    const learned = run?.learned[0];

    if (isRanked(session.mode)) {
        return afterRanked(outcome, dare);
    }

    switch (session.mode) {
        case "learn":
            return afterLesson(outcome, plans);
        case "place":
            return afterShowing(outcome);
        case "checkpoint":
            return afterCheckpoint(outcome);
        case "sequence":
            return session.complete ? afterSequence(session) : leftEarly(session);
        case "review":
            if (!session.complete) {
                return leftEarly(session);
            }

            return session.steps.every((step) => isPrompt({ ...step, mode: "review" }))
                ? afterRetry(session)
                : afterReview(outcome);
        case "pass":
            if (learned !== undefined) {
                return { kind: "learned", chunk: learned, text: "All 100 digits from memory." };
            }

            return session.lives === 0 ? afterSlip(outcome) : { kind: "back" };
        default:
            return session.to === null
                ? afterFree(session)
                : {
                      kind: "page",
                      mood: session.complete ? "cheer" : "happy",
                      title: session.complete ? "Practice done!" : "Good start",
                      text: `${inDigits(session.reached - session.from + 1)} of chunk ${count(chunkOf(session.from))}.`,
                      actions: NEXT,
                  };
    }
}

/** What can follow a session as a whole, for the last of its pages. */
export function actionsOf(ending: Ending): readonly Action[] {
    return "actions" in ending ? ending.actions : NEXT;
}

/** Whether a quest was finished that wasn't before. */
function hasNewQuest({ before, after }: Outcome): boolean {
    const were = new Set(before.quests.today.filter(({ done }) => done).map(({ id }) => id));

    return after.quests.today.some(({ id, done }) => done && !were.has(id));
}

/** What is only ever earned and wasn't there before. The page about the streak shows its own headbands. */
function earnedIn({ before, after }: Outcome): ItemId[] {
    const all: readonly Item[] = ITEMS;

    return all
        .filter(
            ({ id, from }) => from && from.kind !== "streak" && after.owned.has(id) && !before.owned.has(id),
        )
        .map(({ id }) => id);
}

/**
 * Everything worth a page, in order. A page with nothing to say is left out, so there may be none. `aim` is the goal the
 * player picked, in digits, and `flags` the ones reached before it.
 */
export function pagesOf(
    outcome: Outcome,
    ending: Ending,
    aim: number | null,
    flags: readonly number[] = [],
): ResultPage[] {
    const { before, after, run } = outcome;
    const [from, to] = [before.best.ranked, after.best.ranked];
    const goal: ResultPage[] = [];

    if (aim !== null && from < aim) {
        if (to > from) {
            goal.push({ kind: "goal", at: aim, from, to });
        } else if (run?.mode === "ranked" && isGoodTry(run.to, to, roadFrom(aim, flags))) {
            goal.push({ kind: "goal", at: aim, from, to, run: run.to });
        }
    }

    const steps = reachedIn(before.achievements, after.achievements);
    const reached: ResultPage[] = steps.length > 0 ? [{ kind: "reached", steps }] : [];
    const isUp = after.level.level > before.level.level;
    // XP alone isn't worth a page between a slip or leaving early and the next try.
    const isBrief = ending.kind === "back" || ending.kind === "slip";
    const level: ResultPage[] =
        isUp || (!isBrief && after.level.into > before.level.into) ? [{ kind: "level" }] : [];
    const raises = raisedIn(before.medals, after.medals);
    const medals: ResultPage[] = raises.length > 0 ? [{ kind: "raises", raises }] : [];
    const items = earnedIn(outcome);
    const earned: ResultPage[] = items.length > 0 ? [{ kind: "earned", items }] : [];
    const streak: ResultPage[] = after.today.done && !before.today.done ? [{ kind: "streak" }] : [];
    const quests: ResultPage[] = hasNewQuest(outcome) ? [{ kind: "quests" }] : [];
    const all = [...goal, ...reached, ...level, ...medals, ...earned, ...streak, ...quests];

    switch (ending.kind) {
        // Nothing was finished.
        case "back":
            return all;
        case "offer":
            // What it asks is answered last.
            return [...(ending.lesson ? [{ kind: "tally", ...ending.lesson } as const] : []), ...all, ending];
        default:
            return [ending, ...all];
    }
}
