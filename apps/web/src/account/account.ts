import {
    closeInterrupted,
    type DayKey,
    endSession,
    type Finish,
    finishSession,
    type KeyEffect,
    type Overview,
    overview,
    type PiDigits,
    press,
    type Run,
    type Session,
    startSession,
} from "@spidrun/core";
import { type Accessor, batch, createMemo, createRoot, createSignal } from "solid-js";

import type { LiveSessions } from "./live";
import type { Store } from "./store";

/** A finished session and what it changed. It never changes itself, whatever arrives while it shows. */
export interface Outcome extends Omit<Finish, "run"> {
    session: Session;
    /** Null when no digit was right, so there was nothing to save. */
    run: Run | null;
}

export interface AccountSetup {
    store: Store;
    live: LiveSessions;
    pi: PiDigits;
    /** Milliseconds since 1970 that never step back. */
    now: () => number;
    id: () => string;
    /** The game day a moment belongs to; now, when left out. */
    day: (at?: number) => DayKey;
}

/** The player's record on this device, and the only place a session is typed, finished and saved. */
export interface Account {
    overview: Accessor<Overview>;
    /** The session being typed, or the one whose result is showing. */
    session: Accessor<Session | null>;
    outcome: Accessor<Outcome | null>;
    /** True while a finished run couldn't be written to the device. */
    unsaved: Accessor<boolean>;
    begin(mode: "ranked"): void;
    type(digit: number): KeyEffect;
    end(): Promise<void>;
    /** Puts the result away. */
    close(): void;
    saveAgain(): Promise<void>;
    /** Notices that a new day has begun. */
    checkDay(): void;
}

const LIVES = { ranked: 3 };

/** Saves a session after each key. While one save is under way only the newest session waits for the next. */
function draftKeeper(store: Store): { keep: (session: Session) => void; forget: () => void } {
    let next: Session | null = null;
    let busy = false;

    const work = async (): Promise<void> => {
        busy = true;

        while (next !== null) {
            const session = next;
            next = null;
            await store.saveDraft(session).catch((error: unknown) => {
                console.warn("could not save the session so far", error);
            });
        }

        busy = false;
    };

    return {
        keep(session) {
            next = session;

            if (!busy) {
                void work();
            }
        },

        forget() {
            next = null;
        },
    };
}

export async function openAccount({ store, live, pi, now, id, day }: AccountSetup): Promise<Account> {
    const saved = await store.load();
    const drafts = draftKeeper(store);
    const [runs, setRuns] = createSignal<readonly Run[]>(saved.runs);
    const [today, setToday] = createSignal(day());
    const [session, setSession] = createSignal<Session | null>(null);
    const [outcome, setOutcome] = createSignal<Outcome | null>(null);
    const [waiting, setWaiting] = createSignal<readonly Run[]>([]);
    const totals = createRoot(() => createMemo(() => overview(runs(), today())));
    let release = (): void => {};

    const add = (run: Run): void => {
        setRuns((all) => (all.some((known) => known.id === run.id) ? all : [...all, run]));
    };

    const save = async (run: Run): Promise<void> => {
        try {
            await store.saveRun(run);
            setWaiting((all) => all.filter((other) => other.id !== run.id));
            live.tell(run);
        } catch (error) {
            console.warn("could not save the run", error);
            setWaiting((all) => [...all.filter((other) => other.id !== run.id), run]);
        }
    };

    /** The one way any session ends: work out the run, save it, then let every screen see it at once. */
    const finish = async (ended: Session): Promise<void> => {
        const at = ended.endedAt ?? now();
        const finished = finishSession(runs(), ended, { day: day(at), at });
        drafts.forget();

        if (finished) {
            await save(finished.run);
        } else {
            await store.dropDraft(ended.id).catch(() => {});
        }

        const same = overview(runs(), day(at));
        release();
        batch(() => {
            setToday(day());

            if (finished) {
                add(finished.run);
            }

            setOutcome({ session: ended, run: null, before: same, after: same, ...finished });
        });
    };

    const checkDay = (): void => {
        setToday(day());
    };

    live.listen(add);

    const typing = saved.drafts.length > 0 ? await live.held() : new Set<string>();

    for (const draft of saved.drafts.filter((other) => !typing.has(other.id))) {
        const closed = closeInterrupted(draft);

        if (closed.reached < closed.from) {
            await store.dropDraft(closed.id);
        } else {
            await finish(closed);
        }
    }

    return {
        overview: totals,
        session,
        outcome,
        unsaved: () => waiting().length > 0,
        checkDay,

        begin(mode) {
            const started = startSession({ id: id(), mode, from: 1, to: null, lives: LIVES[mode] });

            release = live.hold(started.id);
            batch(() => {
                setOutcome(null);
                setSession(started);
            });
        },

        type(digit) {
            const current = session();

            if (current === null) {
                return "ignored";
            }

            const typed = press(current, pi, digit, now());

            if (typed.effect === "ignored") {
                return "ignored";
            }

            setSession(typed.session);

            if (typed.session.endedAt === null) {
                drafts.keep(typed.session);
            } else {
                void finish(typed.session);
            }

            return typed.effect;
        },

        async end() {
            const current = session();

            if (current === null || current.endedAt !== null) {
                return;
            }

            if (current.startedAt === null) {
                release();
                setSession(null);
                return;
            }

            const ended = endSession(current, now());
            setSession(ended);
            await finish(ended);
        },

        close() {
            batch(() => {
                setOutcome(null);
                setSession(null);
            });
        },

        async saveAgain() {
            for (const run of waiting()) {
                await save(run);
            }
        },
    };
}
