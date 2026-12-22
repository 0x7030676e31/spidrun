import type { PiDigits } from "../pi/digits";

export type Mode = "learn" | "practice" | "place" | "review" | "sequence" | "ranked" | "mercy";

/** After a slip, keys do nothing for this long, so fingers running ahead don't slip twice. */
export const LOCK_MS = 300;

const SPLIT = 100;

export interface SessionSetup {
    id: string;
    mode: Mode;
    /** The first digit to type. */
    from: number;
    /** The last digit to type, or null to go on for as long as there are digits. */
    to: number | null;
    /** Slips it survives, or null when slips never end it. */
    lives: number | null;
}

/** One session being typed. Plain data, so it can be saved as it is after every key. */
export interface Session extends SessionSetup {
    /** The last digit typed right; `from - 1` before the first. */
    reached: number;
    /** Positions typed wrong, in order; a position repeats when it was missed again. */
    slips: number[];
    /** How long each full hundred digits took, in ms. */
    splits: number[];
    startedAt: number | null;
    lastKeyAt: number | null;
    lockedUntil: number;
    endedAt: number | null;
    /** False when it was interrupted and its time can't be trusted. */
    timed: boolean;
}

export type KeyEffect = "right" | "wrong" | "ignored";

export function startSession(setup: SessionSetup): Session {
    const { from, to } = setup;

    if (!Number.isInteger(from) || from < 1 || (to !== null && (!Number.isInteger(to) || to < from))) {
        throw new RangeError(`no digits to type from ${from} to ${to}`);
    }

    return {
        ...setup,
        reached: from - 1,
        slips: [],
        splits: [],
        startedAt: null,
        lastKeyAt: null,
        lockedUntil: 0,
        endedAt: null,
        timed: true,
    };
}

/** Types one key at `now` (ms). An ignored key returns the same session. */
export function press(
    session: Session,
    pi: PiDigits,
    key: number,
    now: number,
): { session: Session; effect: KeyEffect } {
    if (session.endedAt !== null || now < session.lockedUntil) {
        return { session, effect: "ignored" };
    }

    const pos = session.reached + 1;
    const startedAt = session.startedAt ?? now;

    if (pi.at(pos) !== key) {
        const lives = session.lives === null ? null : session.lives - 1;

        return {
            effect: "wrong",
            session: {
                ...session,
                startedAt,
                lives,
                lastKeyAt: now,
                slips: [...session.slips, pos],
                lockedUntil: now + LOCK_MS,
                endedAt: lives === 0 ? now : null,
            },
        };
    }

    const typed = pos - session.from + 1;
    const spent = session.splits.reduce((sum, ms) => sum + ms, 0);

    return {
        effect: "right",
        session: {
            ...session,
            startedAt,
            reached: pos,
            lastKeyAt: now,
            splits: typed % SPLIT === 0 ? [...session.splits, now - startedAt - spent] : session.splits,
            endedAt: pos === (session.to ?? pi.length) ? now : null,
        },
    };
}

export function endSession(session: Session, now: number): Session {
    return session.endedAt === null ? { ...session, endedAt: now } : session;
}

/** Closes a session found after the app was killed. Its digits count; its time doesn't. */
export function closeInterrupted(session: Session): Session {
    return { ...session, timed: false, endedAt: session.endedAt ?? session.lastKeyAt ?? 0 };
}
