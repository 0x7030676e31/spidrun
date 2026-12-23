import type { Activity, Overview, PiDigits, Plan, Plans, Run } from "@spidrun/core";
import { createEffect, For, Match, on, Switch } from "solid-js";

import { comeIn } from "../../lib/motion";
import type { News } from "../../lib/news";
import type { SyncWords } from "../../lib/syncWords";
import { BarsIcon, HomeIcon, MapIcon, TimerIcon } from "../../ui/icons";
import { TopBar } from "../../ui/TopBar";
import { SyncLine } from "../account/SyncLine";
import { Learn } from "../learn/Learn";
import { Stats } from "../stats/Stats";
import styles from "./Home.module.scss";
import { Ranked } from "./Ranked";
import { Today } from "./Today";

export type Tab = "today" | "learn" | "ranked" | "stats";

/** A screen in front of the tabs, before something is typed. */
export type Place = "known" | "room" | "free" | "review" | "sequence" | "digits" | "account";

const TABS = [
    { id: "today", name: "Today", icon: HomeIcon },
    { id: "learn", name: "Learn", icon: MapIcon },
    { id: "ranked", name: "Ranked", icon: TimerIcon },
    { id: "stats", name: "Stats", icon: BarsIcon },
] as const;

interface HomeProps {
    tab: Tab;
    overview: Overview;
    runs: readonly Run[];
    plans: Plans;
    pi: PiDigits;
    news: News | null;
    /** What to tell about the copy in the account, on the portrait or in a line. Null when all is well. */
    sync: SyncWords | null;
    syncAt: "face" | "line";
    canSignIn: boolean;
    /** Whether Today asks to sign in. */
    invites: boolean;
    onInvited: () => void;
    onTab: (tab: Tab) => void;
    onStart: (activity: Activity) => void;
    onOpen: (place: Place) => void;
    onRegroup: (chunk: number, plan: Plan) => Promise<void>;
}

export function Home(props: HomeProps) {
    let content!: HTMLDivElement;
    const at = (tab: Tab): number => TABS.findIndex(({ id }) => id === tab);

    createEffect(
        on(
            () => props.tab,
            (tab, before) => {
                const from = before && at(before) > at(tab) ? -16 : 16;
                comeIn(content, 0, before ? `translateX(${from}px)` : "translateY(14px)", 240);
            },
        ),
    );

    return (
        <div class={styles.home}>
            <nav class={styles.tabs} aria-label="Main">
                <p class={styles.wordmark} aria-hidden="true">
                    s<span>pi</span>drun
                </p>
                <For each={TABS}>
                    {(tab) => (
                        <button
                            type="button"
                            aria-current={props.tab === tab.id ? "page" : undefined}
                            onClick={() => props.onTab(tab.id)}
                        >
                            {tab.icon()}
                            <span>{tab.name}</span>
                        </button>
                    )}
                </For>
            </nav>
            <div class={styles.page}>
                <TopBar
                    overview={props.overview}
                    sync={props.syncAt === "face" ? props.sync : null}
                    onAccount={props.canSignIn ? () => props.onOpen("account") : undefined}
                />
                <SyncLine
                    words={props.syncAt === "line" ? props.sync : null}
                    onOpen={() => props.onOpen("account")}
                />
                <div ref={content} class={styles.content}>
                    <Switch>
                        <Match when={props.tab === "today"}>
                            <Today
                                overview={props.overview}
                                plans={props.plans}
                                invites={props.invites}
                                onInvited={props.onInvited}
                                onStart={props.onStart}
                                onOpen={props.onOpen}
                            />
                        </Match>
                        <Match when={props.tab === "learn"}>
                            <Learn
                                learning={props.overview.learning}
                                plans={props.plans}
                                pi={props.pi}
                                news={props.news}
                                onStart={props.onStart}
                                onShowKnown={() => props.onOpen("known")}
                                onRegroup={props.onRegroup}
                            />
                        </Match>
                        <Match when={props.tab === "ranked"}>
                            <Ranked overview={props.overview} onOpen={props.onOpen} />
                        </Match>
                        <Match when={props.tab === "stats"}>
                            <Stats
                                runs={props.runs}
                                today={props.overview.today.day}
                                onRun={() => props.onOpen("room")}
                            />
                        </Match>
                    </Switch>
                </div>
            </div>
        </div>
    );
}
