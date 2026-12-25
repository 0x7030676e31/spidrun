import {
    type Achievement,
    type Activity,
    type Booster,
    boosterBuy,
    boostsOn,
    buyOf,
    type Chest,
    canBuy,
    carryOn,
    changePlan,
    check,
    chunkOf,
    claimOf,
    closeInterrupted,
    cursorOf,
    type DayKey,
    drawOf,
    type Entry,
    endSession,
    type Finish,
    finishSession,
    freezeBuy,
    groupsOf,
    headbandFor,
    hide,
    type Input,
    type ItemId,
    inputFor,
    type KeyEffect,
    ledgerOf,
    type Overview,
    openingId,
    openingOf,
    overview,
    type PiDigits,
    type Plan,
    type Plans,
    type Prefs,
    peek,
    press,
    type Quest,
    type Roll,
    type Run,
    ranOut,
    repeat,
    rewardsOf,
    rollChest,
    rollOf,
    runOut,
    runsOutAt,
    type Session,
    type SharedPlans,
    type SharedPrefs,
    type Swap,
    settlePlans,
    setupFor,
    startOf,
    startSession,
    swapFor,
    TAPS,
    type Typed,
    takeBack,
    unownedOf,
    type Worn,
    wearable,
} from "@spidrun/core";
import { type Accessor, batch, createMemo, createRoot, createSignal } from "solid-js";

import { log } from "../lib/log";
import type { LiveSessions, News } from "./live";
import type { Opening, Store } from "./store";

/** A finished session and what it changed. It never changes itself, whatever arrives while it shows. */
export interface Outcome extends Omit<Finish, "run"> {
    session: Session;
    /** Null when the lives were gone before anything counted, so there was nothing to save. */
    run: Run | null;
}

/**
 * How something that needs the account's word went. `gone`: another device was faster, or it can't be paid any more.
 * `away`: there was no answer, so nothing happened.
 */
export type Reply = "done" | "gone" | "away";

/** A chest whose first tap settled what it holds. */
export interface Opened {
    chest: Chest;
    roll: Roll;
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
    /** Asks the cloud to add an entry. Null for a guest, whose device has the only say. */
    post?: (make: () => Entry | null) => Promise<Entry | null> | null;
}

/** The player's record on this device, and the only place a session is typed, finished and saved. */
export interface Account {
    overview: Accessor<Overview>;
    /** The chunks whose groups the player changed. */
    plans: Accessor<Plans>;
    /** Another device's groups for chunks that were changed there and here. */
    clashes: Accessor<Plans>;
    /** The player's own goal, color and what they picked to wear. */
    prefs: Accessor<Prefs>;
    /** What is worn: the pick, without anything that isn't the player's. */
    worn: Accessor<Worn>;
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
    /** Changes the goal, the color or what is worn. It shows at once, also when the device can't keep it. */
    prefer(change: Partial<Prefs>): Promise<void>;
    /** Takes the reward of finished quests. A chest goes to the others that wait. */
    claim(quests: readonly Quest[]): Promise<void>;
    /** Takes what achievements pay for the steps that were reached, and answers with it. */
    collect(achievements: readonly Achievement[]): Promise<readonly Entry[]>;
    /** What would come instead of a quest of today, if anything. */
    swapFor(quest: Quest): Swap | null;
    /** Puts that in its place, for what it costs. */
    swap(quest: Quest, swap: Swap): Promise<Reply>;
    /** Chests that were tapped but aren't open yet. */
    openings: Accessor<readonly Opening[]>;
    /** Settles what a chest holds, or finds what was settled before. It can be shown before the reply. */
    openChest(chest: Chest): { roll: Roll; reply: Promise<Reply> };
    /** Remembers a tap. After the last one what the chest held shows everywhere. */
    tapped(chest: Chest, taps: number): void;
    /** Opens several without tapping, one after another, and tells which of them it got to. */
    openAll(chests: readonly Chest[]): Promise<{ opened: Opened[]; reply: Reply }>;
    /** Starts a booster, or adds its time to one of its kind. */
    boost(booster: Booster): Promise<Reply>;
    /** Buys something to wear. It isn't put on by itself. */
    buy(item: ItemId): Promise<Reply>;
    /** Buys one more booster. It isn't started by itself. */
    buyBooster(): Promise<Reply>;
    /** Buys one more streak freeze. */
    buyFreeze(): Promise<Reply>;
    /** Takes in what another device played or changed, once this one has saved it. */
    receive(news: News): void;
    /** All there is, for the player to keep a copy of. */
    everything(): { runs: readonly Run[]; plans: Plans; prefs: Prefs; entries: readonly Entry[] };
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

/** What an ended session came to, for the log. */
function endOf(ended: Session, run: Run | undefined): string {
    const { mode, lives, complete, reached } = ended;
    const why = complete
        ? "all typed"
        : lives === 0
          ? "no lives left"
          : ranOut(ended)
            ? "out of time"
            : "left";
    const paid = run
        ? `${run.from}–${run.to} counts, ${run.xp / 100} XP, ${run.coins} coins`
        : "nothing counts";

    return `${mode} ends at ${reached}, ${why}: ${paid}`;
}

export async function openAccount(setup: AccountSetup): Promise<Account> {
    const { store, live, pi, now, id, random, day, changed, post } = setup;
    const saved = await store.load();
    const drafts = draftKeeper(store);
    const [runs, setRuns] = createSignal<readonly Run[]>(saved.runs);
    const [plans, setPlans] = createSignal<SharedPlans>(saved.plans);
    const [prefs, setPrefs] = createSignal<SharedPrefs>(saved.prefs);
    const [entries, setEntries] = createSignal<readonly Entry[]>(saved.entries);
    const [openings, setOpenings] = createSignal<readonly Opening[]>(saved.openings);
    const [today, setToday] = createSignal(day());
    const [session, setSession] = createSignal<Session | null>(null);
    const [outcome, setOutcome] = createSignal<Outcome | null>(null);
    const [waiting, setWaiting] = createSignal<readonly Run[]>([]);
    /** Without what is in a chest that isn't open yet. */
    const shown = (): readonly Entry[] => {
        const shut = new Set(openings().map(openingId));

        return shut.size > 0 ? entries().filter((entry) => !shut.has(entry.id)) : entries();
    };
    const totals = createRoot(() => createMemo(() => overview(runs(), today(), shown())));
    const worn = createRoot(() => createMemo(() => wearable(prefs().prefs.worn, totals().owned)));
    let release = (): void => {};
    let alarm: ReturnType<typeof setTimeout> | undefined;

    const add = (more: readonly Run[]): void => {
        setRuns((all) => {
            const known = new Set(all.map((run) => run.id));
            const fresh = more.filter((run) => !known.has(run.id));

            return fresh.length > 0 ? [...all, ...fresh] : all;
        });
    };

    /** The keys that change more than the next digit. */
    const follow = (before: Session, after: Session, effect?: KeyEffect): void => {
        if (effect === "wrong" || effect === "forgiven" || effect === "ignored") {
            log(
                "game",
                () => `a key is ${effect} at ${cursorOf(before)}, lives ${after.lives ?? "unlimited"}`,
            );
        }

        if (after.step !== before.step) {
            log("game", () => `step ${after.step + 1} of ${after.steps.length}, from ${after.from}`);
        }

        if (after.paused !== before.paused) {
            log("game", () => (after.paused ? `stops after ${after.reached} to ask` : "goes on"));
        }
    };

    const enlist = (more: readonly Entry[]): void => {
        setEntries((all) => [...ledgerOf([...all, ...more]).values()]);
    };

    const hear = (news: News): void => {
        log("account", () => {
            const [[what, value] = []] = Object.entries(news);

            return `from another device or tab: ${what}${Array.isArray(value) ? `, ${value.length}` : ""}`;
        });

        if ("runs" in news) {
            add(news.runs);
        } else if ("plans" in news) {
            setPlans(news.plans);
        } else if ("entries" in news) {
            enlist(news.entries);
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

    const spread = (standing: readonly Entry[]): void => {
        log(
            "account",
            () => `ledger: ${standing.map(({ id, coins }) => `${id} (${coins} coins)`).join(", ")}`,
        );
        enlist(standing);
        live.tell({ entries: standing });
        changed?.();
    };

    /** Adds entries on this device; the account hears of them later. Answers with those that stand under their names. */
    const record = async (more: readonly Entry[]): Promise<Entry[]> => {
        const standing = await store.addEntries(more);
        spread(standing);

        return standing;
    };

    /** For rewards of a fixed amount, which need no one's word. Empty when the device can't keep them. */
    const take = async (rewards: readonly Entry[]): Promise<readonly Entry[]> => {
        try {
            return await record(rewards);
        } catch (error) {
            console.warn("could not claim", error);

            return [];
        }
    };

    /** The quests of a day are settled by the first thing that depends on them. */
    const settleQuests = async (on: DayKey): Promise<void> => {
        const drawn = drawOf(runs(), ledgerOf(entries()), on);

        if (drawn) {
            await record([drawn]).catch((error: unknown) => console.warn("could not keep the quests", error));
        }
    };

    /** Adds an entry that two devices can't both have: the account decides, or the device alone for a guest. */
    const secure = async (make: () => Entry | null): Promise<Reply> => {
        if (!make()) {
            log("account", () => "what was asked for isn't possible any more");
            return "gone";
        }

        try {
            const asked = post?.(make) ?? null;

            if (asked) {
                return (await asked) ? "done" : "gone";
            }

            const added = await store.addOne((saved) => {
                enlist(saved);

                return make();
            });

            if (!added) {
                return "gone";
            }

            spread([added]);

            return "done";
        } catch (error) {
            console.warn("could not add to the ledger", error);

            return "away";
        }
    };

    const keepOpenings = (make: (all: readonly Opening[]) => readonly Opening[]): void => {
        setOpenings(make);
        void store
            .keepOpenings(openings())
            .catch((error: unknown) => console.warn("could not keep the chest", error));
    };

    const shut = (chest: Chest): void => {
        keepOpenings((all) => all.filter((other) => other.id !== chest.id));
    };

    const openChest = (chest: Chest): { roll: Roll; reply: Promise<Reply> } => {
        const before = ledgerOf(entries()).get(openingId(chest));

        if (before) {
            return { roll: rollOf(before), reply: Promise.resolve("done") };
        }

        const roll = rollChest(
            chest.tier,
            { freezes: totals().freezes, unowned: unownedOf(ledgerOf(entries())) },
            random,
        );
        const entry = openingOf(chest, roll, day());

        return {
            roll,
            reply: secure(() => (ledgerOf(entries()).has(entry.id) ? null : entry)),
        };
    };

    const prefer = async (wanted: Partial<Prefs>): Promise<void> => {
        const make = (all: SharedPrefs): SharedPrefs => ({ ...all, prefs: { ...all.prefs, ...wanted } });
        setPrefs(make);
        log("account", () => `picks ${JSON.stringify(wanted)}`);

        try {
            const next = await store.changePrefs(make);
            live.tell({ prefs: next });
            changed?.();
        } catch (error) {
            console.warn("could not keep the choice", error);
        }
    };

    /** Rho puts a new headband on by himself. */
    const dress = (before: Overview, after: Overview): void => {
        const band = after.longest > before.longest ? headbandFor(after.longest) : null;

        if (band) {
            void prefer({ worn: { ...prefs().prefs.worn, band } });
        }
    };

    /** The one way any session ends: work out the run, save it, then let every screen see it at once. */
    const finish = async (ended: Session): Promise<void> => {
        const at = ended.endedAt ?? now();
        const finished = finishSession({ runs: runs(), entries: shown() }, ended, {
            day: day(at),
            at,
        });
        drafts.forget();
        log("game", () => endOf(ended, finished?.run));

        if (finished) {
            await settleQuests(finished.run.day);
            await save(finished.run);
        } else {
            await store.dropDraft(ended.id).catch(() => {});
        }

        release();

        if (!finished && ended.lives !== 0) {
            setSession(null);
            return;
        }

        const same = overview(runs(), day(at), shown());
        batch(() => {
            setToday(day());

            if (finished) {
                add([finished.run]);
                dress(finished.before, finished.after);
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
        const next = day();

        if (next !== today()) {
            log("account", () => `a new day: ${next}`);
        }

        setToday(next);
    };

    /** For everything but digits: the session changes, or it stays the same when it doesn't apply. */
    const change = (make: (session: Session, now: number) => Session): void => {
        const current = session();
        const next = current && make(current, now());

        if (next && next !== current) {
            follow(current, next);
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
        follow(current, typed.session, typed.effect);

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

    log(
        "account",
        () =>
            `${runs().length} runs, ${entries().length} ledger entries, ${saved.drafts.length} unfinished, day ${today()}`,
    );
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
        worn,
        session,
        outcome,
        unsaved: () => waiting().length > 0,
        checkDay,
        everything: () => ({ runs: runs(), plans: plans().plans, prefs: prefs().prefs, entries: entries() }),

        begin(activity, input = "classic") {
            const { learning, recall, boosters } = totals();
            const boosts = boostsOn(boosters);
            const rules = setupFor(activity, { learning, recall, plans: plans().plans, random });
            const started = startSession(
                {
                    id: id(),
                    ...rules,
                    input: inputFor(rules.mode, input),
                    ...(boosts.length > 0 ? { boosts } : {}),
                },
                now(),
            );

            log(
                "game",
                () =>
                    `${started.mode} begins at ${started.from}, ${started.steps.length} steps, ${started.input ?? "classic"}`,
            );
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
            log("account", () => `new groups for chunk ${chunk}`);
            live.tell({ plans: next });
            changed?.();
        },

        prefer,

        claim: async (quests) => {
            await take(quests.filter((quest) => quest.done && !quest.claimed).map(claimOf));
        },
        collect: (achievements) => take(achievements.flatMap(rewardsOf)),

        swapFor: (quest) => swapFor(runs(), ledgerOf(entries()), quest),

        async swap(quest, wanted) {
            await settleQuests(quest.day);
            const at = now();

            return secure(() => {
                const current = totals().quests.today.find(({ id }) => id === quest.id);
                const next =
                    current?.kind === quest.kind ? swapFor(runs(), ledgerOf(entries()), current) : null;

                return next?.kind === wanted.kind && next.cost === wanted.cost && next.cost <= totals().coins
                    ? next.entry(at)
                    : null;
            });
        },

        // Without an entry nothing was settled: the app was closed before the account answered.
        openings: () => {
            const ledger = ledgerOf(entries());

            return openings().filter((opening) => ledger.has(openingId(opening)));
        },
        openChest,

        tapped(chest, taps) {
            if (taps === TAPS) {
                shut(chest);
            } else {
                keepOpenings((all) => [
                    ...all.filter((other) => other.id !== chest.id),
                    ...(taps > 0 ? [{ id: chest.id, taps }] : []),
                ]);
            }
        },

        async openAll(chests) {
            const opened: Opened[] = [];

            for (const chest of chests) {
                const { roll, reply } = openChest(chest);
                const answer = await reply;

                if (answer === "away") {
                    return { opened, reply: answer };
                }

                if (answer === "done") {
                    shut(chest);
                    opened.push({ chest, roll });
                }
            }

            return { opened, reply: "done" };
        },

        boost: (booster) =>
            secure(() => {
                const isHeld = totals().boosters.held.some(({ id }) => id === booster.id);

                return isHeld ? startOf(booster) : null;
            }),

        buy: (item) =>
            secure(() => {
                const { owned, coins, achieved } = totals();

                return canBuy(item, owned, coins, achieved) ? buyOf(item) : null;
            }),

        buyBooster: () =>
            secure(() => {
                const entry = boosterBuy(ledgerOf(entries()), day());

                return entry && totals().coins + entry.coins >= 0 ? entry : null;
            }),

        buyFreeze: () =>
            secure(() => {
                const { freezes, coins } = totals();
                const entry = freezeBuy(ledgerOf(entries()), freezes, day());

                return entry && coins + entry.coins >= 0 ? entry : null;
            }),

        receive(news) {
            hear(news);
            live.tell(news);
        },
    };
}
