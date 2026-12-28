import {
    type Activity,
    aimOf,
    type Chest,
    type Mode,
    nextReview,
    nextUp,
    type Overview,
    type PiDigits,
    type Plan,
    type Quest,
    type Session,
} from "@spidrun/core";
import {
    batch,
    createEffect,
    createMemo,
    createSignal,
    Match,
    on,
    onCleanup,
    onMount,
    Show,
    Switch,
    untrack,
} from "solid-js";

import styles from "./App.module.scss";
import type { Account } from "./account/account";
import { type Dare, dareFor, rememberDare } from "./lib/dare";
import { type IntroId, introFor, meet } from "./lib/intros";
import { openedChallenge, putChallengeAway } from "./lib/links";
import { log } from "./lib/log";
import { goAway, wait } from "./lib/motion";
import { type News, newsOf } from "./lib/news";
import { isPiDay } from "./lib/piDay";
import { pressSeen } from "./lib/press";
import { remember, rememberAs } from "./lib/remember";
import { hasSidebar } from "./lib/screen";
import { input, theme } from "./lib/settings";
import { saveText } from "./lib/share";
import { syncWords } from "./lib/syncWords";
import { applyTheme } from "./lib/theme";
import { findUpdate, type Update } from "./lib/updates";
import { nextStep } from "./lib/words";
import { startOutside } from "./outside/keep";
import { outside } from "./outside/plugin";
import { remindersMet, setRemindersMet } from "./outside/reminders";
import { AccountPage } from "./screens/account/AccountPage";
import { Arriving } from "./screens/account/Arriving";
import { ClashSheet } from "./screens/account/ClashSheet";
import { InvitePage } from "./screens/account/Invite";
import { NudgePage } from "./screens/account/Nudge";
import { Chests, tierNow } from "./screens/chests/Chests";
import { DareScreen } from "./screens/dare/DareScreen";
import { Digits } from "./screens/digits/Digits";
import { Hello } from "./screens/Hello";
import { Home, isPage, type Place, type Tab } from "./screens/home/Home";
import { Sidebar } from "./screens/home/Sidebar";
import { Intro } from "./screens/intro/Intro";
import { Prep } from "./screens/Prep";
import { Free } from "./screens/practice/Free";
import { Review } from "./screens/practice/Review";
import { Sequence } from "./screens/practice/Sequence";
import { Keyboard } from "./screens/profile/Keyboard";
import { actionsOf, endingOf, pagesOf, type ResultPage } from "./screens/result/endings";
import { Result } from "./screens/result/Result";
import { Room } from "./screens/room/Room";
import { LessonScreen } from "./screens/run/LessonScreen";
import { RunScreen } from "./screens/run/RunScreen";
import { Sharing } from "./screens/share/ShareSheet";
import { lookAt } from "./screens/stats/Chart";
import { LostPage } from "./screens/streak/LostPage";
import { UpdateSheet } from "./screens/UpdateSheet";
import type { Leaving, Membership } from "./sync/membership";
import type { Sync, SyncState } from "./sync/sync";
import { Button } from "./ui/Button";
import { Party, Wearing } from "./ui/Rho";
import { Sheet } from "./ui/Sheet";
import { PARTY_HAT } from "./ui/wearArt";

/** How long the last digit stays before the run makes room for what follows. */
const LAST_LOOK = 520;
const FADE = 130;
/** Coming back sooner than this doesn't ask the cloud for news again. */
const FRESH = 60_000;
/** With a slow connection the app doesn't wait any longer than this for what is in the account. */
const ARRIVAL = 6000;
/** With this many days there is a streak worth a reminder. */
const NUDGE_FROM = 2;
/** A streak shorter than this ends without a word. */
const MISSED_FROM = 3;

/** Which screen the player is on. It outlives the app when signing in starts it again. */
export interface Where {
    tab: Tab;
    /** `invite` asks to sign in, and `nudge` whether to remind. */
    place: Place | "invite" | "nudge" | null;
    /** For a scene in the dev build: chests to open right away. */
    chests?: "first" | "all";
    /** The same, for a kind of run to explain. */
    intro?: IntroId;
    /** And for a streak that ended, however often it was shown. */
    lost?: boolean;
    /** And for a newer version. */
    update?: Update;
}

/** A kind of run being explained. */
interface Explained {
    id: IntroId;
    /** What comes after it. Null when it is only looked at again. */
    begins: (() => void) | null;
}

interface AppProps {
    account: Account;
    member: Membership;
    /** Null for a guest. */
    sync: Sync | null;
    pi: PiDigits;
    now: () => number;
    /** Where to begin. It is kept up to date. */
    where: Where;
    /** Why the app started again, if an account left this device. */
    left: Leaving | null;
    /** What holds the app, to fade one screen out before the next. */
    root: Element;
}

/** Which screen shows follows from the account; only the pauses between them and the open tab are kept here. */
export function App(props: AppProps) {
    const { account, member, sync, where } = props;
    const [greeted, setGreeted] = remember("greeted", false);
    const isNew = () => !greeted() && member.person === null && account.overview().fresh;
    /** Signed in on a device that has nothing yet, so what there is in the account comes first. */
    const [isArriving, setArriving] = createSignal(member.person !== null && account.overview().fresh);

    // Whoever plays here next is greeted again.
    if (props.left) {
        setGreeted(false);
    }

    const [tab, setTab] = createSignal<Tab>(where.tab);
    const [place, setPlace] = createSignal(where.place);
    const [isHot, setHot] = createSignal(false);
    const [news, setNews] = createSignal<News | null>(null);
    const [visit, setVisit] = createSignal<number | null>(null);
    const [leaving, setLeaving] = createSignal(false);
    const [invited, setInvited] = remember("invited", false);
    const [dare, setDare] = rememberDare();
    /** Its link was only just opened. */
    const [isDareNew, setDareNew] = createSignal(false);
    const [clashing, setClashing] = createSignal<Activity | null>(null);
    const [intro, setIntro] = createSignal<Explained | null>(null);
    const [deleted, setDeleted] = createSignal(props.left === "deleted");
    const [chests, setChests] = createSignal<readonly Chest[] | null>(null);
    const [kept, setKept] = createSignal<readonly Chest[]>([]);
    const [isOpening, setOpening] = createSignal(false);
    const [lost, setLost] = createSignal<Overview["ended"]>(null);
    /** The day that ended the last streak this device showed the end of. */
    const [mourned, setMourned] = rememberAs("lost", "", (kept) => (typeof kept === "string" ? kept : null));
    const [update, setUpdate] = createSignal<Update | null>(null);
    /** The newer version the player was offered and didn't take. One that is required is asked for at every start. */
    const [skipped, setSkipped] = rememberAs("update", "", (kept) =>
        typeof kept === "string" ? kept : null,
    );
    const [isPutOff, setPutOff] = createSignal(false);
    /** Nothing from another device is missing, which could still keep a streak. */
    const [isCurrent, setCurrent] = createSignal(sync === null);
    let stage!: HTMLDivElement;
    /** The sidebar stays next to every screen that isn't about one thing only, as typing is. */
    const isBeside = () =>
        hasSidebar() &&
        !isArriving() &&
        !isNew() &&
        !intro() &&
        !(showing() && account.outcome()) &&
        !account.session() &&
        (place() === null ? !lost() : isFramed(place()));
    const wantsInvite = () =>
        member.canSignIn && member.person === null && !invited() && !account.overview().fresh;
    // Trying again in the background says nothing new.
    const synced = createMemo<SyncState>((before) => {
        const state = sync?.state() ?? "saved";

        return state === "sending" ? before : state;
    }, "saved");
    const syncTrouble = createMemo(() => {
        const words = syncWords(synced(), sync?.unsent() ?? 0);

        return words.trouble && words;
    });
    /** The challenge the last run was about, kept while its result shows. */
    const faced = createMemo(
        on(account.outcome, (outcome): Dare | null => outcome && dareFor(dare(), outcome.session)),
    );
    const ending = createMemo(() => {
        const outcome = account.outcome();

        return outcome && endingOf(outcome, account.plans(), faced());
    });
    const pages = createMemo((): ResultPage[] => {
        const [outcome, end] = [account.outcome(), ending()];

        // A goal set on another device meanwhile must not change the pages.
        const { goal, flags } = untrack(account.prefs);

        return outcome && end ? pagesOf(outcome, end, goal, flags) : [];
    });
    const [showing, setShowing] = createSignal(ending() !== null);

    let isGoing = false;

    /** The screen goes at once, with what was pressed still springing back, and then comes what it asked for. */
    const leave = async (then: () => void, screen: Element = props.root): Promise<void> => {
        if (isGoing) {
            log("screen", () => "a press is ignored, as another one is changing the screen");
            return;
        }

        isGoing = true;
        const back = await goAway(screen);

        // Whatever goes wrong, the next press works again.
        try {
            then();
        } finally {
            back();
            isGoing = false;
        }
    };

    /** For a press that leaves its screen where it is: a very quick one is seen first. */
    const stay = (then: () => void): void => {
        void pressSeen().then(then);
    };

    const begin = (activity: Activity, takesDare = false): void => {
        const rival = dare();
        // Trying again right after is about the same challenge.
        const isAgain = rival !== null && rival === faced() && rival.mode === activity.mode;

        batch(() => {
            setGreeted(true);
            setIntro(null);
            setPlace(null);
            setNews(null);
            account.begin(activity, input());

            if (rival && (takesDare || isAgain)) {
                setDare({ ...rival, run: account.session()?.id ?? null });
            }
        });
    };

    /** The first of its kind is explained before it begins. */
    const enter = (activity: Activity, takesDare = false): void => {
        const id = introFor(activity, account.everything().runs);
        const begins = (): void => begin(activity, takesDare);

        void leave(() => (id ? setIntro({ id, begins }) : begins()));
    };

    const start = (activity: Activity): void => {
        if ("chunk" in activity && activity.chunk in account.clashes()) {
            setClashing(activity);
        } else {
            enter(activity);
        }
    };

    const startExplained = ({ id, begins }: Explained): void => {
        meet(id);
        void leave(() => (begins ?? (() => setIntro(null)))());
    };

    /** Not now. A result it was started from has been seen, so that goes too. */
    const leaveIntro = (): void =>
        void leave(() => {
            setIntro(null);

            if (showing() && account.outcome()) {
                putAway();
            }
        });

    const settleClash = async (chunk: number, plan: Plan): Promise<void> => {
        const activity = clashing();

        try {
            await account.regroup(chunk, plan);
        } catch (error) {
            console.warn("could not keep the groups", error);
        }

        setClashing(null);

        if (activity) {
            enter(activity);
        }
    };

    /** Each once: to sign in after the first session that counted, and to be reminded once there is a streak. */
    const invite = (): void => {
        if (place() !== null) {
            return;
        }

        if (wantsInvite()) {
            setInvited(true);
            setPlace("invite");
        } else if (outside() && !remindersMet() && account.overview().streak >= NUDGE_FROM) {
            setRemindersMet(true);
            setPlace("nudge");
        }
    };

    /** A quest that pays with a chest opens it right away. */
    const claim = async (quest: Quest): Promise<void> => {
        await account.claim([quest]);
        const given = account.overview().chests.filter(({ id }) => id === quest.id);

        if (given.length > 0) {
            setChests(given);
        }
    };

    /** What is left from days before goes to the other chests, and a line says so for a moment. */
    const claimAll = async (quests: readonly Quest[]): Promise<void> => {
        await account.claim(quests);
        setKept(account.overview().chests.filter(({ id }) => quests.some((quest) => quest.id === id)));
    };

    const halfOpen = () =>
        account.openings().flatMap(({ id, taps }) => {
            const chest = account.overview().chests.find((one) => one.id === id);

            return chest ? [{ chest, taps, tier: tierNow(account, chest, taps) }] : [];
        });

    const download = (): void => {
        const { runs, plans, prefs, entries } = account.everything();
        const day = account.overview().today.day;
        void saveText(
            `spidrun-${day}.json`,
            JSON.stringify(
                { app: "spidrun", day, name: member.person?.name, runs, rewards: entries, plans, ...prefs },
                null,
                2,
            ),
        );
    };

    const putAway = (): void => {
        const outcome = account.outcome();
        const change = outcome && newsOf(outcome);

        batch(() => {
            setNews(change);

            // What opened on the path is worth seeing there.
            if (change && change.learned.length + (outcome.run?.checkpoints.length ?? 0) > 0) {
                setTab("learn");
            } else if (outcome?.session.mode === "place") {
                setTab("learn");
            }

            account.close();
            invite();
        });
    };

    const close = (): void => void leave(putAway);

    /** Pages in the frame of the tabs change inside it; any other screen takes the place of all of it. */
    const open = (next: Place | null): void => {
        const isInside = (at: string | null): boolean => at === null || isPage(at);

        if (isInside(next) && isInside(place())) {
            setPlace(next);
        } else {
            void leave(() => setPlace(next), isBeside() && isFramed(next) ? stage : undefined);
        }
    };

    const goTo = (next: Tab): void => {
        const show = (): void =>
            batch(() => {
                setNews(null);
                setPlace(null);
                setTab(next);
            });

        // From the sidebar next to a screen that isn't in the frame of the tabs.
        if (place() !== null && !isPage(place())) {
            void leave(show, stage);
        } else {
            show();
        }
    };

    /** A streak that ended and wasn't shown yet, once the player is on Today with nothing else going on. */
    const newlyLost = createMemo(() => {
        const { ended } = account.overview();
        const isBusy = place() !== null || intro() !== null || showing() || account.session() !== null;

        return ended && ended.days >= MISSED_FROM && ended.day !== mourned() && isCurrent() && !isBusy
            ? tab() === "today" && ended
            : null;
    });

    /** What to say about a newer version, once nothing is being typed or shown. */
    const newer = createMemo((): Update | null => {
        const found = update();
        const isBusy =
            account.session() !== null ||
            showing() ||
            intro() !== null ||
            chests() !== null ||
            lost() !== null ||
            deleted();
        const isAnswered = found?.isRequired ? isPutOff() : skipped() === found?.version;

        return isBusy || isAnswered ? null : found;
    });

    const putUpdateOff = (): void => {
        const found = newer();
        setPutOff(true);

        if (found && !found.isRequired) {
            setSkipped(found.version);
        }
    };

    const settle = async (): Promise<void> => {
        const now = ending();

        if (now === null) {
            batch(() => {
                setShowing(false);
                setLeaving(false);
            });
            return;
        }

        if (pages().length > 0) {
            await wait(LAST_LOOK);
        }

        setLeaving(true);
        await wait(FADE);

        if (pages().length === 0) {
            putAway();
        } else {
            setShowing(true);
        }
    };

    const isRoom = () => place() === "room" || place() === "mercy";

    const isRed = createMemo((): boolean => {
        const picked = place() === "dare" ? dare()?.mode : isRoom() && isHot() ? "mercy" : null;
        const mode = account.session()?.mode ?? picked;

        return intro() ? intro()?.id === "mercy" : !showing() && mode === "mercy";
    });

    // Behind every screen, so red fades to red.
    createEffect(() => document.documentElement.toggleAttribute("data-heat", isRed()));

    const shown = createMemo((): string => {
        const kinds = pages().map(({ kind }) => kind);
        const session = account.session();

        if (intro()) {
            return `intro: ${intro()?.id}`;
        }

        if (showing() && account.outcome()) {
            return `result: ${kinds.join(", ")}`;
        }

        return session
            ? `run: ${session.mode}`
            : isArriving()
              ? "arriving"
              : (place() ?? (lost() ? "lost streak" : isNew() ? "hello" : tab()));
    });

    createEffect(() => log("screen", () => `${shown()}${isRed() ? ", red" : ""}`));

    createEffect(() => applyTheme(theme()));

    createEffect(() => {
        document.documentElement.dataset.palette = account.prefs().color;
    });

    createEffect(() => {
        where.tab = tab();
        // Whoever signs in for the first time begins with their day, and signing in again goes on from there.
        where.place = place() === "account" && member.person ? "account" : null;
    });

    createEffect(on(account.outcome, () => void settle(), { defer: true }));

    let isFirst = true;

    createEffect(() => {
        const ended = newlyLost();

        if (ended) {
            const mourn = (): void => {
                batch(() => {
                    setMourned(ended.day);
                    setLost(ended);
                });
            };

            // The app opens with it, or it takes the place of what is there.
            if (isFirst) {
                mourn();
            } else {
                void leave(mourn);
            }
        }

        isFirst = false;
    });

    // The offer says all there is to know about it.
    createEffect(
        on([showing, ending], ([isShowing, now]) => {
            if (isShowing && now?.kind === "offer") {
                meet("pass");
            }
        }),
    );

    // Beaten, so it waits no longer.
    createEffect(
        on(account.outcome, (outcome) => {
            const rival = faced();

            if (outcome && rival && outcome.session.reached > rival.digits) {
                setDare(null);
            }
        }),
    );

    // Whatever is being typed or shown right now is finished first.
    createEffect(
        on(openedChallenge, (challenge) => {
            if (challenge) {
                batch(() => {
                    setDare({ ...challenge, run: null });
                    setDareNew(true);
                    setPlace("dare");
                    putChallengeAway();
                });
            }
        }),
    );

    /** From a widget, a reminder or the icon's shortcuts. Whatever is being typed or shown is finished first. */
    const openRoute = (route: string): void => {
        const [name, ...more] = route.split(":");
        const isBusy = account.session() !== null || showing() || intro() !== null || isNew();
        log("phone", () => `opened at ${route}${isBusy ? ", but the player is busy" : ""}`);

        if (isBusy) {
            return;
        }

        const { learning, today, recall } = account.overview();
        const due = nextReview(recall, today.day);

        if (name === "lesson") {
            start(nextStep(nextUp(learning, account.plans()), account.plans()).activity);
        } else if (name === "review" && due) {
            start({ mode: "review", chunk: due.chunk });
        } else if (name === "run") {
            start({ mode: "ranked" });
        } else if (name === "levels") {
            open("levels");
        } else if (name === "today" || name === "ranked" || name === "stats") {
            if (name === "stats") {
                lookAt(more[0], more[1]);
            }

            batch(() => {
                setPlace(null);
                setTab(name);
            });
        }
    };

    startOutside(account, openRoute);

    const closeDare = (keeps: boolean): void =>
        void leave(() => {
            setGreeted(true);
            setDareNew(false);
            setTab("ranked");
            setPlace(null);

            if (!keeps) {
                setDare(null);
            }
        });

    const dareIn = (session: Session): Dare | null => (dare()?.run === session.id ? dare() : null);

    onMount(() => {
        // Closed while it was being typed: there is no screen left to stay on or to go back from.
        if (ending() !== null && pages().length === 0) {
            putAway();
        }

        let looked = props.now();
        const look = (): void => {
            looked = props.now();
            void findUpdate().then((found) => found && setUpdate(found));
            void sync?.refresh().then(() => {
                setCurrent(sync.state() === "saved");
                setArriving(false);
            });
        };
        const notice = (): void => {
            if (document.visibilityState === "visible") {
                account.checkDay();
            }
        };
        const comeBack = (): void => {
            notice();

            if (document.visibilityState === "visible" && props.now() - looked > FRESH) {
                look();
            }
        };
        const timer = setInterval(notice, 30_000);
        const arrival = setTimeout(() => setArriving(false), ARRIVAL);

        if (__DEV_UI__ && where.chests) {
            setChests(account.overview().chests.slice(0, where.chests === "first" ? 1 : undefined));
        }

        if (__DEV_UI__ && where.intro) {
            setIntro({ id: where.intro, begins: null });
        }

        if (__DEV_UI__ && where.lost) {
            setLost(account.overview().ended);
        }

        if (__DEV_UI__ && where.update) {
            setUpdate(where.update);
        }

        look();
        document.addEventListener("visibilitychange", comeBack);
        window.addEventListener("online", look);
        onCleanup(() => {
            clearInterval(timer);
            clearTimeout(arrival);
            document.removeEventListener("visibilitychange", comeBack);
            window.removeEventListener("online", look);
        });
    });

    return (
        <Wearing.Provider value={account.worn}>
            <Party.Provider value={() => (isPiDay(account.overview().today.day) ? PARTY_HAT : {})}>
                <Sharing.Provider
                    value={{
                        pi: props.pi,
                        today: () => account.overview().today.day,
                        owned: () => account.overview().owned,
                    }}
                >
                    <div class={styles.app} data-beside={isBeside() || undefined}>
                        <Show when={isBeside()}>
                            <Sidebar
                                tab={tab()}
                                place={placeOf(place())}
                                overview={account.overview()}
                                sync={syncTrouble()}
                                onTab={goTo}
                                onOpen={open}
                            />
                        </Show>
                        <div ref={stage} class={styles.stage}>
                            <Switch
                                fallback={
                                    <Home
                                        account={account}
                                        tab={tab()}
                                        page={pageAt(place())}
                                        dare={dare()}
                                        overview={account.overview()}
                                        runs={account.everything().runs}
                                        plans={account.plans()}
                                        pi={props.pi}
                                        news={news()}
                                        visit={visit()}
                                        onVisit={(chunk) => {
                                            batch(() => {
                                                setVisit(chunk);

                                                if (chunk !== null) {
                                                    setNews(null);
                                                    setPlace(null);
                                                    setTab("learn");
                                                }
                                            });
                                        }}
                                        sync={syncTrouble()}
                                        canSignIn={member.canSignIn}
                                        onTab={goTo}
                                        onStart={start}
                                        onOpen={open}
                                        onIntro={(id) => void leave(() => setIntro({ id, begins: null }))}
                                        onRegroup={account.regroup}
                                        prefs={account.prefs()}
                                        onPrefer={account.prefer}
                                        person={member.person}
                                        onClaim={(quest) => void claim(quest)}
                                        onClaimAll={(quests) => void claimAll(quests)}
                                        swapFor={account.swapFor}
                                        onSwap={account.swap}
                                        halfOpen={halfOpen()}
                                        opening={isOpening()}
                                        kept={kept()}
                                        onKeptSeen={() => setKept([])}
                                        onChests={setChests}
                                        onCollect={account.collect}
                                        onBoost={account.boost}
                                        worn={account.worn()}
                                        onBuy={account.buy}
                                        onBuyBooster={account.buyBooster}
                                        onBuyFreeze={account.buyFreeze}
                                    />
                                }
                            >
                                <Match when={isArriving()}>
                                    <Arriving />
                                </Match>
                                <Match when={intro()} keyed>
                                    {(explained) => (
                                        <Intro
                                            id={explained.id}
                                            pi={props.pi}
                                            again={explained.begins === null}
                                            onStart={() => startExplained(explained)}
                                            onBack={leaveIntro}
                                        />
                                    )}
                                </Match>
                                <Match when={showing() && account.outcome()} keyed>
                                    {(outcome) => (
                                        <Result
                                            outcome={outcome}
                                            pages={pages()}
                                            actions={actionsOf(endingOf(outcome, account.plans(), faced()))}
                                            plans={account.plans()}
                                            pi={props.pi}
                                            overview={account.overview()}
                                            prefs={account.prefs()}
                                            onPrefer={account.prefer}
                                            onClaim={(quest) => void claim(quest)}
                                            onChests={setChests}
                                            opening={chests() !== null}
                                            unsaved={account.unsaved()}
                                            onSaveAgain={() => void account.saveAgain()}
                                            onStart={start}
                                            onDone={close}
                                        />
                                    )}
                                </Match>
                                <Match when={isStepwise(account.session()?.mode) && account.session()}>
                                    {(session) => (
                                        <LessonScreen
                                            session={session()}
                                            pi={props.pi}
                                            leaving={leaving()}
                                            onDigit={account.type}
                                            onCheck={account.check}
                                            onTakeBack={account.takeBack}
                                            onEnd={() => void account.end()}
                                            onPeek={account.peek}
                                            onHide={account.hide}
                                            onCarryOn={() => stay(account.carryOn)}
                                            onRepeat={() => stay(account.repeat)}
                                        />
                                    )}
                                </Match>
                                <Match when={account.session()}>
                                    {(session) => (
                                        <RunScreen
                                            session={session()}
                                            pi={props.pi}
                                            now={props.now}
                                            goal={aimOf(account.prefs(), 0).at}
                                            dare={dareIn(session())}
                                            furthest={account.overview().learning.furthest}
                                            leaving={leaving()}
                                            plans={account.plans()}
                                            onDigit={account.type}
                                            onCheck={account.check}
                                            onTakeBack={account.takeBack}
                                            onEnd={() => void account.end()}
                                            onPeek={account.peek}
                                            // At once, so no digit typed right after it is lost. The panel shows the press as it goes.
                                            onCarryOn={account.carryOn}
                                        />
                                    )}
                                </Match>
                                <Match when={place() === "dare" && dare()}>
                                    {(challenge) => (
                                        <DareScreen
                                            challenge={challenge()}
                                            onTake={() => enter({ mode: challenge().mode }, true)}
                                            onClose={() => closeDare(true)}
                                            onDrop={isDareNew() ? undefined : () => closeDare(false)}
                                        />
                                    )}
                                </Match>
                                <Match when={place() === "keyboard"}>
                                    <Keyboard onBack={() => open("settings")} />
                                </Match>
                                <Match when={place() === "known"}>
                                    <Prep
                                        onStart={() => start({ mode: "place" })}
                                        onBack={() => open(null)}
                                    />
                                </Match>
                                <Match when={isRoom()}>
                                    <Room
                                        hard={place() === "mercy"}
                                        overview={account.overview()}
                                        pi={props.pi}
                                        onHeat={setHot}
                                        onStart={(mode) => start({ mode })}
                                        onBack={() => open(null)}
                                    />
                                </Match>
                                <Match when={place() === "free"}>
                                    <Free
                                        overview={account.overview()}
                                        goal={account.prefs().goal}
                                        pi={props.pi}
                                        onStart={start}
                                        onBack={() => open(null)}
                                    />
                                </Match>
                                <Match when={place() === "review"}>
                                    <Review
                                        overview={account.overview()}
                                        onStart={start}
                                        onBack={() => open(null)}
                                    />
                                </Match>
                                <Match when={place() === "sequence"}>
                                    <Sequence
                                        overview={account.overview()}
                                        pi={props.pi}
                                        onStart={start}
                                        onBack={() => open(null)}
                                    />
                                </Match>
                                <Match when={place() === "digits"}>
                                    <Digits
                                        overview={account.overview()}
                                        plans={account.plans()}
                                        pi={props.pi}
                                        onBack={() => open(null)}
                                    />
                                </Match>
                                <Match when={place() === "account"}>
                                    <AccountPage
                                        person={member.person}
                                        state={synced()}
                                        unsent={sync?.unsent() ?? 0}
                                        onPrepare={member.prepare}
                                        onSignIn={member.signIn}
                                        onSignOut={member.signOut}
                                        onErase={member.erase}
                                        onTryAgain={() => void sync?.refresh()}
                                        onDownload={download}
                                        onBack={() => open(isNew() ? null : "profile")}
                                    />
                                </Match>
                                <Match when={place() === "invite"}>
                                    <InvitePage
                                        onPrepare={member.prepare}
                                        onSignIn={member.signIn}
                                        onLater={() => open(null)}
                                    />
                                </Match>
                                <Match when={place() === "nudge"}>
                                    <NudgePage runs={account.everything().runs} onDone={() => open(null)} />
                                </Match>
                                <Match when={lost()} keyed>
                                    {(ended) => (
                                        <LostPage
                                            ended={ended}
                                            longest={account.overview().longest}
                                            onRun={() =>
                                                void leave(() => {
                                                    batch(() => {
                                                        setLost(null);
                                                        setPlace("room");
                                                    });
                                                })
                                            }
                                            onClose={() => void leave(() => setLost(null))}
                                        />
                                    )}
                                </Match>
                                <Match when={isNew()}>
                                    <Hello
                                        onStart={() => start({ mode: "learn", chunk: 1, section: 0 })}
                                        onShowKnown={() => open("known")}
                                        onSkip={() => void leave(() => setGreeted(true))}
                                        onSignIn={member.canSignIn ? () => open("account") : undefined}
                                    />
                                </Match>
                            </Switch>
                        </div>
                    </div>
                    <ClashSheet
                        chunk={chunkIn(clashing())}
                        plans={account.plans()}
                        clashes={account.clashes()}
                        pi={props.pi}
                        onPick={(chunk, plan) => void settleClash(chunk, plan)}
                        onClose={() => setClashing(null)}
                    />
                    <Chests
                        account={account}
                        pi={props.pi}
                        chests={chests()}
                        onBusy={setOpening}
                        onDone={() => setChests(null)}
                    />
                    <Sheet
                        open={deleted()}
                        title="Your account was deleted"
                        onClose={() => setDeleted(false)}
                    >
                        <p>That was done on another device, so this one starts over.</p>
                        <Button kind="main" onClick={() => setDeleted(false)}>
                            OK
                        </Button>
                    </Sheet>
                    <UpdateSheet update={newer()} onClose={putUpdateOff} />
                </Sharing.Provider>
            </Party.Provider>
        </Wearing.Provider>
    );
}

/** Screens with one thing to set or to read. On a wide window the sidebar stays next to them. */
const FRAMED: ReadonlySet<string> = new Set([
    "keyboard",
    "known",
    "free",
    "review",
    "sequence",
    "digits",
    "account",
] satisfies Place[]);

const isFramed = (place: string | null): boolean => place === null || isPage(place) || FRAMED.has(place);

const placeOf = (place: Where["place"]): Place | null =>
    place === "invite" || place === "nudge" ? null : place;

const pageAt = (place: string | null) => (isPage(place) ? place : null);

const chunkIn = (activity: Activity | null): number | null =>
    activity && "chunk" in activity ? activity.chunk : null;

const STEPWISE: ReadonlySet<Mode> = new Set(["learn", "checkpoint", "review", "sequence"]);
const isStepwise = (mode: Mode | undefined): boolean => mode !== undefined && STEPWISE.has(mode);
