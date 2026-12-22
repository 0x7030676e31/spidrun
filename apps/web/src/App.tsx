import type { Activity, PiDigits } from "@spidrun/core";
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
import { isCalm, wait } from "./lib/motion";
import { type News, newsOf } from "./lib/news";
import { Hello } from "./screens/Hello";
import { Home, type Tab } from "./screens/home/Home";
import { ChunkFace, partsOf } from "./screens/learn/Node";
import { Prep } from "./screens/Prep";
import { endingOf } from "./screens/result/endings";
import { type Spot, spotsOnScreen } from "./screens/result/gather";
import { MedalPage } from "./screens/result/MedalPage";
import { Page } from "./screens/result/Page";
import { Tally } from "./screens/result/Tally";
import { LessonScreen } from "./screens/run/LessonScreen";
import { RunScreen } from "./screens/run/RunScreen";
import { Rho } from "./ui/Rho";

/** How long the last digit stays before the run makes room for what follows. */
const LAST_LOOK = 520;
const FADE = 130;

/** Which screen shows follows from the account; only the pauses between them and the open tab are kept here. */
export function App(props: { account: Account; pi: PiDigits; now: () => number }) {
    const { account } = props;
    const [greeted, setGreeted] = createSignal(!account.overview().fresh);
    const [tab, setTab] = createSignal<Tab>("today");
    const [preparing, setPreparing] = createSignal(false);
    const [news, setNews] = createSignal<News | null>(null);
    const [leaving, setLeaving] = createSignal(false);
    const [spots, setSpots] = createSignal<Spot[]>([]);
    const ending = createMemo(() => {
        const outcome = account.outcome();

        return outcome && endingOf(outcome, account.plans());
    });
    const [showing, setShowing] = createSignal(ending() !== null);

    const start = (activity: Activity): void => {
        batch(() => {
            setGreeted(true);
            setPreparing(false);
            setNews(null);
            account.begin(activity);
        });
    };

    const close = (): void => {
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

    const settle = async (): Promise<void> => {
        const now = ending();

        if (now === null) {
            batch(() => {
                setShowing(false);
                setLeaving(false);
            });
            return;
        }

        if (now.kind === "stay") {
            return;
        }

        if (now.kind !== "back") {
            await wait(LAST_LOOK);
        }

        // The digits of a learned chunk leave their lines themselves; everything else makes room first.
        setSpots(now.kind === "medal" && !isCalm() ? spotsOnScreen() : []);

        if (spots().length === 0) {
            setLeaving(true);
            await wait(FADE);
        }

        if (now.kind === "back") {
            close();
        } else {
            setShowing(true);
        }
    };

    createEffect(on(account.outcome, () => void settle(), { defer: true }));

    onMount(() => {
        // Closed while it was being typed: there is no screen left to stay on or to go back from.
        if (ending()?.kind === "back" || ending()?.kind === "stay") {
            close();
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

    const slipped = () => (ending()?.kind === "stay" ? account.outcome() : null);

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
                    onShowKnown={() => setPreparing(true)}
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
                        onCarryOn={account.carryOn}
                        onRepeat={account.repeat}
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
                        onDigit={account.type}
                        onEnd={() => void account.end()}
                        onPeek={account.peek}
                        onStart={start}
                        onClose={close}
                    />
                )}
            </Match>
            <Match when={preparing()}>
                <Prep onStart={() => start({ mode: "place" })} onBack={() => setPreparing(false)} />
            </Match>
            <Match when={!greeted()}>
                <Hello
                    onStart={() => start({ mode: "learn", chunk: 1, section: 0 })}
                    onShowKnown={() => setPreparing(true)}
                />
            </Match>
        </Switch>
    );
}

const isStepwise = (mode: string | undefined): boolean => mode === "learn" || mode === "checkpoint";
