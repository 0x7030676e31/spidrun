import type { Activity, Mode, PiDigits } from "@spidrun/core";
import {
    batch,
    createEffect,
    createMemo,
    createSignal,
    Match,
    on,
    onCleanup,
    onMount,
    Switch,
} from "solid-js";

import type { Account } from "./account/account";
import { isDesign } from "./dev/designs";
import { slipWords } from "./dev/designs/slipWords";
import { goAway, isCalm, wait } from "./lib/motion";
import { type News, newsOf } from "./lib/news";
import { pressSeen } from "./lib/press";
import { Digits } from "./screens/digits/Digits";
import { Free } from "./screens/free/Free";
import { Hello } from "./screens/Hello";
import { Home, type Place, type Tab } from "./screens/home/Home";
import { ChunkFace, partsOf } from "./screens/learn/Node";
import { Prep } from "./screens/Prep";
import { type Ending, endingOf } from "./screens/result/endings";
import { type Spot, spotsOnScreen } from "./screens/result/gather";
import { MedalPage } from "./screens/result/MedalPage";
import { Page } from "./screens/result/Page";
import { Tally } from "./screens/result/Tally";
import { Review } from "./screens/review/Review";
import { Room } from "./screens/room/Room";
import { LessonScreen } from "./screens/run/LessonScreen";
import { RunScreen } from "./screens/run/RunScreen";
import { Sequence } from "./screens/sequence/Sequence";
import { Rho } from "./ui/Rho";

/** How long the last digit stays before the run makes room for what follows. */
const LAST_LOOK = 520;
const FADE = 130;

interface AppProps {
    account: Account;
    pi: PiDigits;
    now: () => number;
    tab?: Tab;
    place?: Place;
    /** What holds the app, to fade one screen out before the next. */
    root: Element;
}

/** Which screen shows follows from the account; only the pauses between them and the open tab are kept here. */
export function App(props: AppProps) {
    const { account } = props;
    const [greeted, setGreeted] = createSignal(!account.overview().fresh);
    const [tab, setTab] = createSignal<Tab>(props.tab ?? "today");
    const [place, setPlace] = createSignal<Place | null>(props.place ?? null);
    const [isHot, setHot] = createSignal(false);
    const [news, setNews] = createSignal<News | null>(null);
    const [leaving, setLeaving] = createSignal(false);
    const [spots, setSpots] = createSignal<Spot[]>([]);
    const [lit, setLit] = createSignal(false);
    const ending = createMemo(() => {
        const outcome = account.outcome();

        return outcome && endingOf(outcome, account.plans());
    });
    const [showing, setShowing] = createSignal(ending() !== null);

    let isGoing = false;

    /** What was pressed springs back while its screen goes, and only then comes what it asked for. */
    const leave = async (then: () => void): Promise<void> => {
        if (isGoing) {
            return;
        }

        isGoing = true;
        await pressSeen();
        const back = await goAway(props.root);
        then();
        back();
        isGoing = false;
    };

    /** The same for a press that leaves its screen where it is. */
    const stay = (then: () => void): void => {
        void pressSeen().then(then);
    };

    const begin = (activity: Activity): void => {
        batch(() => {
            setGreeted(true);
            setPlace(null);
            setNews(null);
            account.begin(activity);
        });
    };

    const start = (activity: Activity): void => void leave(() => begin(activity));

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
        });
    };

    const close = (): void => void leave(putAway);
    const open = (next: Place | null): void => void leave(() => setPlace(next));

    /** Whether a slip in a perfect pass is told on the run's own screen. */
    const staysOn = (kind: Ending["kind"] | undefined): boolean =>
        kind === "stay" && !(__DEV_UI__ && isDesign("slip", "page"));

    /** The run goes and what follows comes. The digits of a learned chunk leave their lines themselves. */
    const moveOn = async (to: Ending, digits: Spot[]): Promise<void> => {
        setSpots(digits);

        if (digits.length === 0) {
            setLeaving(true);
            await wait(FADE);
        }

        if (to.kind === "back") {
            putAway();
        } else {
            setShowing(true);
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

        if (staysOn(now.kind)) {
            return;
        }

        if (now.kind !== "back") {
            await wait(LAST_LOOK);
        }

        if (__DEV_UI__ && now.kind === "medal" && isDesign("medal", "light")) {
            setLit(true);
            return;
        }

        await moveOn(now, now.kind === "medal" && !isCalm() ? spotsOnScreen() : []);
    };

    // Behind every screen, so red fades to red.
    createEffect(() => {
        const isRed = showing() ? false : (account.session()?.mode ?? (isHot() ? "mercy" : "")) === "mercy";
        document.documentElement.toggleAttribute("data-heat", isRed);
    });

    createEffect(on(account.outcome, () => void settle(), { defer: true }));

    onMount(() => {
        // Closed while it was being typed: there is no screen left to stay on or to go back from.
        if (ending()?.kind === "back" || ending()?.kind === "stay") {
            putAway();
        }

        const notice = (): void => {
            if (document.visibilityState === "visible") {
                account.checkDay();
            }
        };
        const timer = setInterval(notice, 30_000);

        document.addEventListener("visibilitychange", notice);
        onCleanup(() => {
            clearInterval(timer);
            document.removeEventListener("visibilitychange", notice);
        });
    });

    const slipped = () => (staysOn(ending()?.kind) ? account.outcome() : null);

    const onLit = async (): Promise<void> => {
        const now = ending();

        if (now) {
            await moveOn(now, []);
        }

        setLit(false);
    };

    return (
        <Switch
            fallback={
                <Home
                    tab={tab()}
                    overview={account.overview()}
                    plans={account.plans()}
                    pi={props.pi}
                    news={news()}
                    onTab={(next) => {
                        setNews(null);
                        setTab(next);
                    }}
                    onStart={start}
                    onOpen={open}
                    onRegroup={account.regroup}
                />
            }
        >
            <Match when={showing() && account.outcome()} keyed>
                {(outcome) => {
                    const said = endingOf(outcome, account.plans());
                    const common = {
                        outcome,
                        get unsaved() {
                            return account.unsaved();
                        },
                        onSaveAgain: () => void account.saveAgain(),
                        onStart: start,
                        onDone: close,
                    };

                    switch (said.kind) {
                        case "tally":
                            return <Tally {...common} words={said} pi={props.pi} />;
                        case "page":
                            return <Page {...common} words={said} art={<Rho mood={said.mood} />} />;
                        case "offer":
                            return (
                                <Page
                                    {...common}
                                    words={said}
                                    art={
                                        <ChunkFace
                                            chunk={said.chunk}
                                            state="now"
                                            parts={partsOf(account.plans(), said.chunk, () => 1)}
                                        />
                                    }
                                />
                            );
                        case "medal":
                            return <MedalPage {...common} text={said.text} spots={spots()} />;
                        case "stay":
                            return __DEV_UI__ ? (
                                <Page
                                    {...common}
                                    words={slipWords(outcome, props.pi)}
                                    art={<Rho mood="thinking" />}
                                />
                            ) : null;
                        default:
                            return null;
                    }
                }}
            </Match>
            <Match when={isStepwise(account.session()?.mode) && account.session()}>
                {(session) => (
                    <LessonScreen
                        session={session()}
                        pi={props.pi}
                        leaving={leaving()}
                        onDigit={account.type}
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
                        furthest={account.overview().learning.furthest}
                        slipped={slipped()}
                        leaving={leaving()}
                        plans={account.plans()}
                        lit={lit()}
                        onDigit={account.type}
                        onEnd={() => void account.end()}
                        onPeek={account.peek}
                        // At once, so no digit typed right after it is lost. The panel shows the press as it goes.
                        onCarryOn={account.carryOn}
                        // Trying again winds the same lines back.
                        onStart={(next) => (next.mode === "pass" ? stay(() => begin(next)) : start(next))}
                        onClose={close}
                        onLit={() => void onLit()}
                    />
                )}
            </Match>
            <Match when={place() === "known"}>
                <Prep onStart={() => start({ mode: "place" })} onBack={() => open(null)} />
            </Match>
            <Match when={place() === "room"}>
                <Room
                    overview={account.overview()}
                    pi={props.pi}
                    onHeat={setHot}
                    onStart={(mode) => start({ mode })}
                    onBack={() => open(null)}
                />
            </Match>
            <Match when={place() === "free"}>
                <Free overview={account.overview()} pi={props.pi} onStart={start} onBack={() => open(null)} />
            </Match>
            <Match when={place() === "review"}>
                <Review overview={account.overview()} onStart={start} onBack={() => open(null)} />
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
            <Match when={!greeted()}>
                <Hello
                    onStart={() => start({ mode: "learn", chunk: 1, section: 0 })}
                    onShowKnown={() => open("known")}
                />
            </Match>
        </Switch>
    );
}

const STEPWISE: ReadonlySet<Mode> = new Set(["learn", "checkpoint", "review", "sequence"]);
const isStepwise = (mode: Mode | undefined): boolean => mode !== undefined && STEPWISE.has(mode);
