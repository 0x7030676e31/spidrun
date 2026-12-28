import type { PiDigits } from "../pi/digits";
import type { Doubles } from "../rewards/boosters";
import { covers, type Span } from "../util/span";
import type { SequenceAbout } from "./drills";
import { refilled, runOut } from "./reserve";

export const MODES = [
    "learn",
    "pass",
    "checkpoint",
    "practice",
    "place",
    "review",
    "sequence",
    "ranked",
    "mercy",
] as const;

export type Mode = (typeof MODES)[number];

/** Classic takes every digit as it is typed. Runway holds what is typed from memory until the player checks it all at once. */
export type Input = "classic" | "runway";

/** Modes where the player may look at a group. */
export const PEEKS: ReadonlySet<Mode> = new Set(["learn", "practice", "review", "sequence"]);

/** The only modes that move the player along the path. All others pay and train, and leave it as it was. */
export const TEACHES: ReadonlySet<Mode> = new Set(["learn", "pass", "checkpoint", "place"]);

/** After a slip, keys do nothing for this long, so fingers running ahead don't slip twice. */
export const LOCK_MS = 300;

/** The pause between two steps, for the last digit to be seen. */
export const STEP_MS = 420;

/**
 * Lessons forgive what the fingers were still doing, in ms. A wrong key within `start` of a step appearing, and at most
 * `digits` into it, only puts the step back to its start, and gives `more` time, up to `most` in all.
 * After a slip, more wrong keys do nothing for `slip`.
 */
export const EASE = { start: 800, more: 500, most: 2500, digits: 3, slip: 900 } as const;

export const SPLIT = 100;

/**
 * - `type`: digits to type once.
 * - `copy`: a new group, shown while it is typed.
 * - `warmup`: one try at something learned before.
 * - `stage`: asked again until it's clean.
 * - `weakest`, `again`: extra practice at the end of a lesson with a slip. The weakest group is only known when it comes.
 */
export type StepKind = "type" | "copy" | "warmup" | "stage" | "weakest" | "again";

export interface Step {
    kind: StepKind;
    from: number;
    /** Null to go on for as long as there are digits. */
    to: number | null;
}

export interface SessionSetup {
    id: string;
    mode: Mode;
    steps: readonly Step[];
    /** Slips it survives, or null when slips never end it. */
    lives: number | null;
    /** The lives there are again after every hundred digits. */
    refill?: number;
    /** Time runs out unless right digits keep coming. */
    drains?: boolean;
    /** The player's own groups, for Peek and for showing the one that slipped. */
    groups?: readonly Span[];
    /** A digit to reach, where it stops and asks whether to go on. */
    aim?: number;
    /** Classic when left out. */
    input?: Input;
    /** What a sequence asks for, to go on with more of the same. */
    sequence?: SequenceAbout;
    /** The section a lesson is about. */
    lesson?: { chunk: number; section: number };
    /** The boosters that were on when it began. They last until it ends. */
    boosts?: readonly Doubles[];
}

/** One try at a stretch of digits from memory. */
export interface Try {
    from: number;
    /** The last digit typed right. */
    to: number;
    slips: number[];
    /** Groups the player got help with during this try. */
    aided: Span[];
}

/** A digit typed ahead, and when. */
export interface Pending {
    digit: number;
    at: number;
}

/** One session being typed. Plain data, so it can be saved as it is after every key. */
export interface Session extends SessionSetup {
    /** Index in `steps` of what is being typed, and its digits. */
    step: number;
    from: number;
    to: number | null;
    /** The last digit typed right; `from - 1` before the first. */
    reached: number;
    /** In Runway, the digits typed after `reached` and not checked yet. */
    pending: readonly Pending[];
    /** The first of those was checked and is wrong. The next digit takes its place. */
    flagged: boolean;
    /** Tries that are over. Copied digits are never one. */
    tries: Try[];
    /** Every position typed wrong so far, in order; a position repeats when it was missed again. */
    slips: number[];
    /** The slips of the try under way, and the groups helped with. */
    missed: number[];
    aided: Span[];
    /** Digits shown at the start of this try, after two slips at the same place. */
    hint: Span | null;
    /** Slips in this step since it began or since the last hint. */
    stuck: number[];
    /** A stage is learned or the aim is reached, and the player chooses what comes next. */
    paused: boolean;
    /** Some stage had to be asked for again, so the lesson ends with extra practice. */
    stumbled: boolean;
    /** Until when a wrong key is forgiven: right after a step appears, and after a slip. */
    fresh: { until: number; end: number };
    easedUntil: number;
    /** How long each full hundred digits took, in ms, in a session of one step. */
    splits: number[];
    startedAt: number | null;
    lastKeyAt: number | null;
    lockedUntil: number;
    /** What was left of the time reserve at the last key, from 1 to 0. Null in modes without one. */
    reserve: number | null;
    endedAt: number | null;
    /** Everything asked for was typed. */
    complete: boolean;
    /** False when it was interrupted and its time can't be trusted. */
    timed: boolean;
}

/** `forgiven` is a wrong key that doesn't count, and `held` one that waits for its check. */
export type KeyEffect = "right" | "wrong" | "held" | "forgiven" | "ignored";

export interface Typed {
    session: Session;
    effect: KeyEffect;
}

export function inputFor(mode: Mode, wanted: Input): Input {
    return mode === "mercy" ? "classic" : wanted;
}

export function stepOf(session: Session): Step {
    const step = session.steps[session.step];

    if (!step) {
        throw new RangeError(`no step ${session.step} in session ${session.id}`);
    }

    return step;
}

/** The parts of a session that begin again with every try. */
function freshTry(from: number, now: number) {
    return {
        reached: from - 1,
        pending: [],
        flagged: false,
        missed: [],
        aided: [],
        hint: null,
        paused: false,
        fresh: { until: now + EASE.start, end: now + EASE.most },
        easedUntil: 0,
    };
}

export function startSession(setup: SessionSetup, now = 0): Session {
    const first = setup.steps[0];

    if (!first) {
        throw new RangeError("a session needs something to type");
    }

    for (const { from, to } of setup.steps) {
        if (!Number.isInteger(from) || from < 1 || (to !== null && (!Number.isInteger(to) || to < from))) {
            throw new RangeError(`no digits to type from ${from} to ${to}`);
        }
    }

    if (setup.input !== undefined && setup.input !== inputFor(setup.mode, setup.input)) {
        throw new RangeError(`${setup.mode} can't be typed in ${setup.input}`);
    }

    return {
        ...setup,
        ...freshTry(first.from, now),
        step: 0,
        from: first.from,
        to: first.to,
        tries: [],
        slips: [],
        stuck: [],
        stumbled: false,
        splits: [],
        startedAt: null,
        lastKeyAt: null,
        lockedUntil: 0,
        reserve: setup.drains ? 1 : null,
        endedAt: null,
        complete: false,
        timed: true,
    };
}

/** The group with the most slips so far; the second one when none has more than the others. */
function weakestGroup(groups: readonly Span[], slips: readonly number[]): Span | null {
    const count = ([from, to]: Span): number => slips.filter((pos) => pos >= from && pos <= to).length;
    const first = groups[1] ?? groups[0] ?? null;

    return first && groups.reduce((worst, group) => (count(group) > count(worst) ? group : worst), first);
}

function groupAt(session: Session, pos: number, groups: readonly Span[] = session.groups ?? []): Span {
    const known = groups.find(([from, to]) => pos >= from && pos <= to);

    if (known) {
        return known;
    }

    // Outside any group, five at a time from where the step starts.
    const from = pos - ((pos - session.from) % 5);

    return [from, Math.min(from + 4, session.to ?? from + 4)];
}

function goTo(session: Session, index: number, now: number): Session {
    const step = session.steps[index];

    if (!step) {
        return { ...session, complete: true, endedAt: now };
    }

    const weakest = step.kind === "weakest" ? weakestGroup(session.groups ?? [], session.slips) : null;
    const [from, to] = weakest ?? [step.from, step.to];

    return {
        ...session,
        ...freshTry(from, now + STEP_MS),
        step: index,
        from,
        to,
        stuck: [],
        lockedUntil: now + STEP_MS,
    };
}

/** Asks for the same step again. After two slips at one place, its group is shown up to there for a try that won't count. */
function tryAgain(session: Session, now: number): Session {
    const last = session.stuck.at(-1);
    const again = {
        ...session,
        ...freshTry(session.from, now + STEP_MS),
        stumbled: true,
        lockedUntil: now + STEP_MS,
    };

    if (last === undefined || session.stuck.filter((pos) => pos === last).length < 2) {
        return again;
    }

    const group = groupAt(session, last);
    const start = Math.max(group[0], session.from);

    return { ...again, stuck: [], aided: [group], hint: [start, Math.max(start, last - 1)] };
}

/** What follows once the last digit of a step is typed. */
function finishStep(session: Session, now: number): Session {
    const { kind } = stepOf(session);

    if (kind === "copy") {
        return goTo(session, session.step + 1, now);
    }

    const done: Session = { ...session, tries: [...session.tries, openTry(session)] };

    if (kind === "type" || kind === "warmup") {
        return goTo(done, session.step + 1, now);
    }

    if (session.missed.length > 0 || session.aided.length > 0) {
        return tryAgain(done, now);
    }

    if (kind !== "stage") {
        return goTo(done, session.step + 1, now);
    }

    const later = session.steps.slice(session.step + 1);
    const over = later.length === 0 || (!session.stumbled && later.every((step) => step.kind !== "stage"));

    return over ? { ...done, complete: true, endedAt: now } : { ...done, paused: true };
}

function openTry(session: Session): Try {
    return { from: session.from, to: session.reached, slips: session.missed, aided: session.aided };
}

/** Keys wait for a check. Never while copying: the digits are there to see, so there is nothing to look over first. */
export function holds(session: Session): boolean {
    return session.input === "runway" && stepOf(session).kind !== "copy";
}

/** What was checked was never a finger running ahead. */
function forgives(session: Session): boolean {
    return session.mode === "learn" && !holds(session);
}

function miss(session: Session, pos: number, now: number): Typed {
    if (forgives(session)) {
        if (now < session.fresh.until && session.reached - session.from + 1 <= EASE.digits) {
            const until = Math.min(session.fresh.end, Math.max(session.fresh.until, now + EASE.more));

            return {
                effect: "forgiven",
                session: { ...session, reached: session.from - 1, fresh: { ...session.fresh, until } },
            };
        }

        if (now < session.easedUntil) {
            return { effect: "forgiven", session };
        }
    }

    const lives = session.lives === null ? null : session.lives - 1;

    return {
        effect: "wrong",
        session: {
            ...session,
            startedAt: session.startedAt ?? now,
            lives,
            lastKeyAt: now,
            slips: [...session.slips, pos],
            missed: [...session.missed, pos],
            stuck: [...session.stuck, pos],
            lockedUntil: now + LOCK_MS,
            easedUntil: now + EASE.slip,
            endedAt: lives === 0 ? now : null,
        },
    };
}

/** Takes the next digit, which is right and was typed at `at`. */
function take(session: Session, pi: PiDigits, at: number, now: number): Session {
    const pos = session.reached + 1;
    const startedAt = session.startedAt ?? at;
    const full = (pos - session.from + 1) % SPLIT === 0;
    const spent = session.splits.reduce((sum, ms) => sum + ms, 0);
    const typed: Session = {
        ...session,
        startedAt,
        reached: pos,
        lastKeyAt: at,
        reserve: refilled(session, at),
        lives: full && session.refill !== undefined ? session.refill : session.lives,
        splits:
            full && session.steps.length === 1 ? [...session.splits, at - startedAt - spent] : session.splits,
    };

    if (pos === (session.to ?? pi.length)) {
        return finishStep(typed, now);
    }

    return pos === session.aim ? { ...typed, paused: true } : typed;
}

const isShut = (session: Session, now: number): boolean =>
    session.endedAt !== null || session.paused || now < session.lockedUntil;

/** Types one key at `now` (ms). An ignored key returns the same session, or an ended one if time ran out before it. */
export function press(session: Session, pi: PiDigits, key: number, now: number): Typed {
    if (isShut(session, now)) {
        return { session, effect: "ignored" };
    }

    if (holds(session)) {
        return hold(session, pi, key, now);
    }

    const late = runOut(session, now);

    if (late !== session) {
        return { session: late, effect: "ignored" };
    }

    const pos = session.reached + 1;

    return pi.at(pos) === key
        ? { effect: "right", session: take(session, pi, now, now) }
        : miss(session, pos, now);
}

/** The digit the next key types. In Runway that is after everything typed ahead, or at the digit found wrong. */
export function cursorOf(session: Session): number {
    return session.reached + 1 + (session.flagged ? 0 : session.pending.length);
}

/** Typing ahead goes no further than what is asked for, or than a goal still to come. */
function hold(session: Session, pi: PiDigits, digit: number, now: number): Typed {
    const { aim, reached, pending } = session;
    const last = Math.min(session.to ?? pi.length, aim !== undefined && aim > reached ? aim : pi.length);

    if (cursorOf(session) > last) {
        return { session, effect: "ignored" };
    }

    const typed = { digit, at: now };

    return {
        effect: "held",
        session: {
            ...session,
            startedAt: session.startedAt ?? now,
            pending: session.flagged ? [typed, ...pending.slice(1)] : [...pending, typed],
            flagged: false,
        },
    };
}

/** Deletes the last digit typed ahead. The same session when there is none. */
export function takeBack(session: Session): Session {
    const pending = session.pending.slice(0, -1);

    return session.pending.length === 0 || session.endedAt !== null
        ? session
        : { ...session, pending, flagged: session.flagged && pending.length > 0 };
}

/** Checks what was typed ahead, up to the first wrong digit. Everything after that one stays for later. */
export function check(session: Session, pi: PiDigits, now: number): Typed {
    if (isShut(session, now) || session.flagged || session.pending.length === 0) {
        return { session, effect: "ignored" };
    }

    let next: Session = { ...session, pending: [] };

    for (const [i, { digit, at }] of session.pending.entries()) {
        const pos = next.reached + 1;

        if (pi.at(pos) !== digit) {
            const missed = miss(next, pos, now);

            return {
                ...missed,
                session: { ...missed.session, pending: session.pending.slice(i), flagged: true },
            };
        }

        // A digit put right is typed later than the ones that were waiting behind it.
        next = take(next, pi, Math.max(at, next.lastKeyAt ?? at), now);
    }

    return { effect: "right", session: next.complete ? { ...next, endedAt: next.lastKeyAt } : next };
}

/** The aim was just reached. The clock stands still until the player has chosen. */
export function waits(session: Session): boolean {
    return session.paused && session.aim !== undefined && session.endedAt === null;
}

/**
 * Helps with the group the player is in: none of it counts in this try. The same session where Peek isn't allowed.
 * `groups` are the player's around here, for a session that doesn't bring its own.
 */
export function peek(session: Session, groups?: readonly Span[]): Session {
    if (
        !PEEKS.has(session.mode) ||
        session.endedAt !== null ||
        session.paused ||
        stepOf(session).kind === "copy"
    ) {
        return session;
    }

    const at = Math.min(cursorOf(session), session.to ?? Number.POSITIVE_INFINITY);
    const group = groupAt(session, at, session.groups ?? groups);

    return session.aided.some((known) => covers(known, group))
        ? session
        : { ...session, aided: [...session.aided, group] };
}

/** Stops copying a new group and asks for it from memory. */
export function hide(session: Session, now: number): Session {
    return stepOf(session).kind === "copy"
        ? { ...goTo(session, session.step + 1, now), lockedUntil: now }
        : session;
}

export function carryOn(session: Session, now: number): Session {
    if (waits(session)) {
        const waited = now - (session.lastKeyAt ?? now);

        return {
            ...session,
            paused: false,
            startedAt: session.startedAt === null ? null : session.startedAt + waited,
            lastKeyAt: now,
        };
    }

    return session.paused ? { ...goTo(session, session.step + 1, now), lockedUntil: now } : session;
}

export function repeat(session: Session, now: number): Session {
    return session.paused ? { ...session, ...freshTry(session.from, now), stuck: [] } : session;
}

/** The player ends it. Its clock stops at the last key, so being asked whether to go on costs no time. */
export function endSession(session: Session, now: number): Session {
    return session.endedAt === null ? { ...session, endedAt: session.lastKeyAt ?? now } : session;
}

/** Closes a session found after the app was killed. Its digits count; its time doesn't. */
export function closeInterrupted(session: Session): Session {
    return { ...session, timed: false, endedAt: session.endedAt ?? session.lastKeyAt ?? 0 };
}

/** Every try that counts. A try left open counts too, except in a lesson. */
export function triesOf(session: Session): Try[] {
    const open =
        session.mode !== "learn" && !session.complete && session.reached >= session.from
            ? [openTry(session)]
            : [];

    return [...session.tries, ...open];
}
