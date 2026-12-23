import {
    type Activity,
    carryOn,
    changePlan,
    check,
    chunkOf,
    closeInterrupted,
    cursorOf,
    type DayKey,
    endSession,
    type Finish,
    finishSession,
    groupsOf,
    hide,
    type Input,
    inputFor,
    type KeyEffect,
    type Overview,
    overview,
    type PiDigits,
    type Plan,
    type Plans,
    type Prefs,
    peek,
    press,
    type Run,
    repeat,
    runOut,
    runsOutAt,
    type Session,
    type SharedPlans,
    type SharedPrefs,
    settlePlans,
    setupFor,
    startSession,
    type Typed,
    takeBack,
} from "@spidrun/core";
import { type Accessor, batch, createMemo, createRoot, createSignal } from "solid-js";

import type { LiveSessions, News } from "./live";
import type { Store } from "./store";

/** A finished session and what it changed. It never changes itself, whatever arrives while it shows. */
export interface Outcome extends Omit<Finish, "run"> {
    session: Session;
    /** Null when the lives were gone before anything counted, so there was nothing to save. */
    run: Run | null;
}

export interface AccountSetup {
    store: Store;
    live: LiveSessions;
    pi: PiDigits;
    /** Milliseconds since 1970 that never step back. */
    now: () => number;
    id: () => string;
    /** From 0 up to 1. */
    random: () => number;
    /** The game day a moment belongs to; now, when left out. */
    day: (at?: number) => DayKey;
    /** Called when there is something the cloud doesn't have yet. */
    changed?: () => void;
}

/** The player's record on this device, and the only place a session is typed, finished and saved. */
export interface Account {
    overview: Accessor<Overview>;
    /** The chunks whose groups the player changed. */
    plans: Accessor<Plans>;
    /** Another device's groups for chunks that were changed there and here. */
    clashes: Accessor<Plans>;
    /** The player's own goal and color. */
    prefs: Accessor<Prefs>;
    /** The session being typed, or the one whose result is showing. */
    session: Accessor<Session | null>;
    outcome: Accessor<Outcome | null>;
    /** True while a finished run couldn't be written to the device. */
    unsaved: Accessor<boolean>;
    /** Typed in Classic unless `input` says otherwise. */
    begin(activity: Activity, input?: Input): void;
    type(digit: number): KeyEffect;
    /** In Runway: checks what was typed ahead, or deletes the last of it. */
    check(): KeyEffect;
    takeBack(): void;
    /** Shows the group being typed; it won't count this time. */
    peek(): void;
    /** Done looking at a new group. */
    hide(): void;
    /** After a learned stage: on to the next one, or the same once more. */
    carryOn(): void;
    repeat(): void;
    end(): Promise<void>;
    /** Puts the result away. */
    close(): void;
    saveAgain(): Promise<void>;
    /** Changes a chunk's groups. Fails, changing nothing, when the device can't keep them. */
    regroup(chunk: number, plan: Plan): Promise<void>;
    /** Changes the goal or the color. It shows at once, also when the device can't keep it. */
    prefer(change: Partial<Prefs>): Promise<void>;
    /** Takes in what another device played or changed, once this one has saved it. */
    receive(news: News): void;
    /** All there is, for the player to keep a copy of. */
    everything(): { runs: readonly Run[]; plans: Plans; prefs: Prefs };
    /** Notices that a new day has begun. */
    checkDay(): void;
}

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

export async function openAccount(setup: AccountSetup): Promise<Account> {
    const { store, live, pi, now, id, random, day, changed } = setup;
    const saved = await store.load();
    const drafts = draftKeeper(store);
    const [runs, setRuns] = createSignal<readonly Run[]>(saved.runs);
    const [plans, setPlans] = createSignal<SharedPlans>(saved.plans);
    const [prefs, setPrefs] = createSignal<SharedPrefs>(saved.prefs);
    const [today, setToday] = createSignal(day());
    const [session, setSession] = createSignal<Session | null>(null);
    const [outcome, setOutcome] = createSignal<Outcome | null>(null);
    const [waiting, setWaiting] = createSignal<readonly Run[]>([]);
    const totals = createRoot(() => createMemo(() => overview(runs(), today())));
    let release = (): void => {};
    let alarm: ReturnType<typeof setTimeout> | undefined;

    const add = (more: readonly Run[]): void => {
        setRuns((all) => {
            const known = new Set(all.map((run) => run.id));
            const fresh = more.filter((run) => !known.has(run.id));

            return fresh.length > 0 ? [...all, ...fresh] : all;
        });
    };

    const hear = (news: News): void => {
        if ("runs" in news) {
            add(news.runs);
        } else if ("plans" in news) {
            setPlans(news.plans);
        } else {
            setPrefs(news.prefs);
        }
    };

    const save = async (run: Run): Promise<void> => {
        try {
            await store.saveRun(run);
            setWaiting((all) => all.filter((other) => other.id !== run.id));
            live.tell({ runs: [run] });
            changed?.();
        } catch (error) {
            console.warn("could not save the run", error);
            setWaiting((all) => [...all.filter((other) => other.id !== run.id), run]);
        }
    };

    /** The one way any session ends: work out the run, save it, then let every screen see it at once. */
    const finish = async (ended: Session): Promise<void> => {
        const at = ended.endedAt ?? now();
        const finished = finishSession({ runs: runs(), plans: plans().plans }, ended, { day: day(at), at });
        drafts.forget();

        if (finished) {
            await save(finished.run);
        } else {
            await store.dropDraft(ended.id).catch(() => {});
        }

        release();

        if (!finished && ended.lives !== 0) {
            setSession(null);
            return;
        }

        const same = overview(runs(), day(at));
        batch(() => {
            setToday(day());

            if (finished) {
                add([finished.run]);
            }

            setOutcome({ session: ended, run: null, before: same, after: same, ...finished });
        });
    };

    /** Waits for the time reserve to run out, in case no key comes before. */
    const watchTime = (): void => {
        clearTimeout(alarm);
        const current = session();
        const out = current?.endedAt === null ? runsOutAt(current) : null;

        if (current && out !== null) {
            alarm = setTimeout(() => {
                const late = runOut(current, now());

                if (session() !== current) {
                    return;
                }

                if (late === current) {
                    watchTime();
                } else {
                    setSession(late);
                    void finish(late);
                }
            }, out - now());
        }
    };

    const checkDay = (): void => {
        setToday(day());
    };

    /** For everything but digits: the session changes, or it stays the same when it doesn't apply. */
    const change = (make: (session: Session, now: number) => Session): void => {
        const current = session();
        const next = current && make(current, now());

        if (next && next !== current) {
            setSession(next);
            drafts.keep(next);
        }
    };

    /** For digits: they can also end the session. */
    const enter = (make: (session: Session, now: number) => Typed): KeyEffect => {
        const current = session();

        if (current === null) {
            return "ignored";
        }

        const typed = make(current, now());

        if (typed.session === current) {
            return "ignored";
        }

        setSession(typed.session);
        watchTime();

        if (typed.session.endedAt === null) {
            drafts.keep(typed.session);
        } else {
            void finish(typed.session);
        }

        return typed.effect;
    };

    live.listen(hear);

    const typing = saved.drafts.length > 0 ? await live.held() : new Set<string>();

    for (const draft of saved.drafts.filter((other) => !typing.has(other.id))) {
        await finish(closeInterrupted(draft));
    }

    return {
        overview: totals,
        plans: () => plans().plans,
        clashes: () => plans().clashes,
        prefs: () => prefs().prefs,
        session,
        outcome,
        unsaved: () => waiting().length > 0,
        checkDay,
        everything: () => ({ runs: runs(), plans: plans().plans, prefs: prefs().prefs }),

        begin(activity, input = "classic") {
            const { learning, recall } = totals();
            const rules = setupFor(activity, { learning, recall, plans: plans().plans, random });
            const started = startSession({ id: id(), ...rules, input: inputFor(rules.mode, input) }, now());

            release = live.hold(started.id);
            batch(() => {
                setOutcome(null);
                setSession(started);
            });
        },

        type: (digit) => enter((current, at) => press(current, pi, digit, at)),
        check: () => enter((current, at) => check(current, pi, at)),
        takeBack: () => change(takeBack),
        peek: () => change((current) => peek(current, groupsOf(plans().plans, chunkOf(cursorOf(current))))),
        hide: () => change(hide),
        carryOn: () => change(carryOn),
        repeat: () => change(repeat),

        async end() {
            const current = session();

            if (current === null || current.endedAt !== null) {
                return;
            }

            const at = now();
            const ended = endSession(runOut(current, at), at);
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

        async regroup(chunk, plan) {
            const { learned } = totals().learning;
            const next = await store.changePlans((all) =>
                settlePlans(all, chunk, changePlan(all.plans, chunk, plan, learned)),
            );
            setPlans(next);
            live.tell({ plans: next });
            changed?.();
        },

        async prefer(wanted) {
            const make = (all: SharedPrefs): SharedPrefs => ({ ...all, prefs: { ...all.prefs, ...wanted } });
            setPrefs(make);

            try {
                const next = await store.changePrefs(make);
                live.tell({ prefs: next });
                changed?.();
            } catch (error) {
                console.warn("could not keep the choice", error);
            }
        },

        receive(news) {
            hear(news);
            live.tell(news);
        },
    };
}
