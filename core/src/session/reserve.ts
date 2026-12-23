import type { Session } from "./session";

/** Every right digit gives back a tenth of the reserve, and it never holds more than 1. */
const GAIN = 0.1;
/** How much of the reserve goes each second, at the first digit and from `STEADY_AFTER` digits on. */
const DRAIN = { first: 0.1, most: 0.15 } as const;
const STEADY_AFTER = 500;

/** What the reserve loses each second after so many right digits. */
export function drainAt(digits: number): number {
    const k = Math.min(1, digits / STEADY_AFTER);

    return DRAIN.first + (DRAIN.most - DRAIN.first) * k * k * (3 - 2 * k);
}

const drainOf = (session: Session): number => drainAt(session.reached - session.from + 1);

/** What is left of the reserve, from 1 to 0. Null in modes without one. */
export function reserveAt(session: Session, now: number): number | null {
    if (session.reserve === null || session.lastKeyAt === null) {
        return session.reserve;
    }

    const passed = Math.max(0, now - session.lastKeyAt) / 1000;

    return Math.max(0, session.reserve - passed * drainOf(session));
}

export function refilled(session: Session, now: number): number | null {
    const left = reserveAt(session, now);

    return left === null ? null : Math.min(1, left + GAIN);
}

/** The moment the reserve is empty if no key comes. Null before the first key and in modes without one. */
export function runsOutAt(session: Session): number | null {
    return session.reserve === null || session.lastKeyAt === null
        ? null
        : Math.ceil(session.lastKeyAt + (1000 * session.reserve) / drainOf(session));
}

/** Whether time running out is what ended it. */
export function ranOut(session: Session): boolean {
    return session.endedAt !== null && session.endedAt === runsOutAt(session);
}

/** Ends a session whose reserve ran out, at the moment it did. Otherwise the same session. */
export function runOut(session: Session, now: number): Session {
    const out = runsOutAt(session);

    return session.endedAt === null && out !== null && now >= out ? { ...session, endedAt: out } : session;
}
