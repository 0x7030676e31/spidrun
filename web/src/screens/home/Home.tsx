import {
    type Achievement,
    type Activity,
    type Booster,
    type Challenge,
    type Chest,
    type Entry,
    type ItemId,
    nextUp,
    type Overview,
    type PiDigits,
    type Plan,
    type Plans,
    type Prefs,
    type Run,
    type Worn,
} from "@spidrun/core";
import { createEffect, createMemo, For, Match, on, Show, Switch } from "solid-js";

import type { Account, Reply } from "../../account/account";
import type { IntroId } from "../../lib/intros";
import { comeIn } from "../../lib/motion";
import type { News } from "../../lib/news";
import { hasRail, hasSidebar, isUpright } from "../../lib/screen";
import type { SyncWords } from "../../lib/syncWords";
import { nextStep } from "../../lib/words";
import type { Person } from "../../sync/identity";
import { BarsIcon, HomeIcon, MapIcon, TimerIcon } from "../../ui/icons";
import { TopBar } from "../../ui/TopBar";
import { Achievements } from "../achievements/Achievements";
import { type HalfOpen, Inventory } from "../chests/Inventory";
import { GoalCard } from "../journey/GoalCard";
import { GoalPage } from "../journey/GoalPage";
import { Learn } from "../learn/Learn";
import { HowTo } from "../profile/HowTo";
import { Levels } from "../profile/Levels";
import { Profile } from "../profile/Profile";
import { Settings } from "../profile/Settings";
import { ChestLine } from "../quests/ChestLine";
import { type QuestActions, Quests } from "../quests/Quests";
import { Stats } from "../stats/Stats";
import { Streak } from "../streak/Streak";
import { Wardrobe } from "../wardrobe/Wardrobe";
import { Widgets } from "../widgets/Widgets";
import styles from "./Home.module.scss";
import { Ranked } from "./Ranked";
import { Today } from "./Today";

export type Tab = "today" | "learn" | "ranked" | "stats";

/** Opened from the flame and the portrait, in the same frame as the tabs. */
const PAGES = [
    "streak",
    "profile",
    "levels",
    "goal",
    "achievements",
    "inventory",
    "wardrobe",
    "settings",
    "howto",
    "widgets",
] as const;
export type Page = (typeof PAGES)[number];

/** A screen in front of the tabs. */
export type Place =
    | Page
    | "keyboard"
    | "known"
    | "room"
    /** The room with No Mercy picked. */
    | "mercy"
    | "free"
    | "review"
    | "sequence"
    | "digits"
    | "account"
    /** A friend's challenge. */
    | "dare";

export const isPage = (place: string | null): place is Page =>
    (PAGES as readonly (string | null)[]).includes(place);

export const TABS = [
    { id: "today", name: "Today", icon: HomeIcon },
    { id: "learn", name: "Learn", icon: MapIcon },
    { id: "ranked", name: "Ranked", icon: TimerIcon },
    { id: "stats", name: "Stats", icon: BarsIcon },
] as const;

const ORDER: readonly (Tab | Page)[] = [...TABS.map(({ id }) => id), ...PAGES];

interface HomeProps extends QuestActions {
    account: Account;
    /** A friend's challenge that waits. */
    dare: Challenge | null;
    tab: Tab;
    /** Shown instead of the tab. */
    page: Page | null;
    overview: Overview;
    runs: readonly Run[];
    plans: Plans;
    pi: PiDigits;
    news: News | null;
    /** A chunk the path goes to and opens, once. */
    visit: number | null;
    onVisit: (chunk: number | null) => void;
    /** What to tell about the copy in the account, on the portrait. Null when all is well. */
    sync: SyncWords | null;
    canSignIn: boolean;
    onTab: (tab: Tab) => void;
    onStart: (activity: Activity) => void;
    /** Explains a kind of run once more. */
    onIntro: (id: IntroId) => void;
    onOpen: (place: Place | null) => void;
    prefs: Prefs;
    onPrefer: (change: Partial<Prefs>) => void;
    person: Person | null;
    onRegroup: (chunk: number, plan: Plan) => Promise<void>;
    halfOpen: readonly HalfOpen[];
    /** Several chests are being opened at once. */
    opening: boolean;
    onBoost: (booster: Booster) => Promise<Reply>;
    worn: Worn;
    onBuy: (item: ItemId) => Promise<Reply>;
    onBuyBooster: () => Promise<Reply>;
    onBuyFreeze: () => Promise<Reply>;
    /** Chests that were just put away without being opened. */
    kept: readonly Chest[];
    onKeptSeen: () => void;
    onChests: (chests: readonly Chest[]) => void;
    onCollect: (achievements: readonly Achievement[]) => Promise<readonly Entry[]>;
}

/** What needs all of a wide window. Next to the rest there are cards. */
const FULL: ReadonlySet<Tab | Page> = new Set([
    "stats",
    "profile",
    "goal",
    "achievements",
    "wardrobe",
    "settings",
]);

export function Home(props: HomeProps) {
    let content!: HTMLDivElement;
    const shown = createMemo(() => props.page ?? props.tab);
    /** The page the wardrobe was opened from; the coins above open it from anywhere. */
    let shopFrom: Page | null = "profile";
    /** A page that needs all the height there is. It has a button back. */
    const isRoomy = () => shown() === "wardrobe" && isUpright();
    const isFull = () => FULL.has(shown());
    const at = (id: Tab | Page): number => ORDER.indexOf(id);

    createEffect(
        on(shown, (now, before) => {
            if (now === "wardrobe" && before) {
                shopFrom = isPage(before) ? before : null;
            }

            const from = before && at(before) > at(now) ? -16 : 16;
            comeIn(content, 0, before ? `translateX(${from}px)` : "translateY(14px)", 240);
        }),
    );

    return (
        <div class={styles.home}>
            <Show when={!hasSidebar()}>
                <nav
                    class={styles.dock}
                    aria-label="Main"
                    data-away={isRoomy() || undefined}
                    inert={isRoomy()}
                >
                    <div class={styles.tabs}>
                        <For each={TABS}>
                            {(tab) => (
                                <button
                                    type="button"
                                    aria-current={shown() === tab.id ? "page" : undefined}
                                    onClick={() => props.onTab(tab.id)}
                                >
                                    {tab.icon()}
                                    <span>{tab.name}</span>
                                </button>
                            )}
                        </For>
                    </div>
                </nav>
            </Show>
            <div class={styles.page} data-full={isFull() || undefined}>
                <TopBar
                    overview={props.overview}
                    sync={props.sync}
                    onStreak={() => props.onOpen("streak")}
                    onCoins={() => props.onOpen("wardrobe")}
                    onBest={() => props.onTab("ranked")}
                    onProfile={hasSidebar() ? undefined : () => props.onOpen("profile")}
                />
                <div ref={content} class={styles.content}>
                    <Switch>
                        <Match when={props.page === "streak"}>
                            <Streak
                                overview={props.overview}
                                onRun={() => props.onOpen("room")}
                                onStats={() => props.onTab("stats")}
                                onBuyFreeze={props.onBuyFreeze}
                                onBack={() => props.onOpen(null)}
                            />
                        </Match>
                        <Match when={props.page === "profile"}>
                            <Profile
                                overview={props.overview}
                                plans={props.plans}
                                prefs={props.prefs}
                                person={props.person}
                                sync={props.sync}
                                pi={props.pi}
                                onVisit={props.onVisit}
                                canSignIn={props.canSignIn}
                                onOpen={props.onOpen}
                            />
                        </Match>
                        <Match when={props.page === "levels"}>
                            <Levels
                                level={props.overview.level}
                                pi={props.pi}
                                onBack={() => props.onOpen("profile")}
                            />
                        </Match>
                        <Match when={props.page === "goal"}>
                            <GoalPage
                                overview={props.overview}
                                plans={props.plans}
                                prefs={props.prefs}
                                onPrefer={props.onPrefer}
                                onRun={() => props.onOpen("room")}
                                onStart={props.onStart}
                                onBack={() => props.onOpen("profile")}
                            />
                        </Match>
                        <Match when={props.page === "achievements"}>
                            <Achievements
                                achievements={props.overview.achievements}
                                chests={props.overview.chests}
                                onCollect={props.onCollect}
                                onChests={props.onChests}
                                onWardrobe={() => props.onOpen("wardrobe")}
                                onBack={() => props.onOpen("profile")}
                            />
                        </Match>
                        <Match when={props.page === "inventory"}>
                            <Inventory
                                chests={props.overview.chests}
                                half={props.halfOpen}
                                opening={props.opening}
                                onOpen={props.onChests}
                                boosters={props.overview.boosters}
                                onBoost={props.onBoost}
                                offer={props.overview.boosterOffer}
                                coins={props.overview.coins}
                                onBuyBooster={props.onBuyBooster}
                                onBack={() => props.onOpen("profile")}
                            />
                        </Match>
                        <Match when={props.page === "wardrobe"}>
                            <Wardrobe
                                coins={props.overview.coins}
                                owned={props.overview.owned}
                                achieved={props.overview.achieved}
                                worn={props.worn}
                                onWear={(worn) => props.onPrefer({ worn })}
                                onBuy={props.onBuy}
                                onBack={() => props.onOpen(shopFrom)}
                            />
                        </Match>
                        <Match when={props.page === "settings"}>
                            <Settings
                                prefs={props.prefs}
                                runs={props.runs}
                                onPrefer={props.onPrefer}
                                onKeyboard={() => props.onOpen("keyboard")}
                                onHowTo={() => props.onOpen("howto")}
                                onBack={() => props.onOpen("profile")}
                            />
                        </Match>
                        <Match when={props.page === "howto"}>
                            <HowTo onOpen={props.onIntro} onBack={() => props.onOpen("settings")} />
                        </Match>
                        <Match when={props.page === "widgets"}>
                            <Widgets account={props.account} onBack={() => props.onOpen("profile")} />
                        </Match>
                        <Match when={props.tab === "today"}>
                            <Today
                                overview={props.overview}
                                plans={props.plans}
                                pi={props.pi}
                                onClaim={props.onClaim}
                                onClaimAll={props.onClaimAll}
                                swapFor={props.swapFor}
                                onSwap={props.onSwap}
                                onStart={props.onStart}
                                onOpen={props.onOpen}
                            />
                        </Match>
                        <Match when={props.tab === "learn"}>
                            <Learn
                                learning={props.overview.learning}
                                medals={props.overview.medals}
                                visit={props.visit}
                                onVisited={() => props.onVisit(null)}
                                plans={props.plans}
                                pi={props.pi}
                                news={props.news}
                                goal={props.prefs.goal}
                                best={props.overview.best.ranked}
                                onStart={props.onStart}
                                onShowKnown={() => props.onOpen("known")}
                                onRegroup={props.onRegroup}
                            />
                        </Match>
                        <Match when={props.tab === "ranked"}>
                            <Ranked dare={props.dare} overview={props.overview} onOpen={props.onOpen} />
                        </Match>
                        <Match when={props.tab === "stats"}>
                            <Stats
                                runs={props.runs}
                                longest={props.overview.longest}
                                forgiven={props.overview.forgiven}
                                today={props.overview.today.day}
                                onRun={() => props.onOpen("room")}
                            />
                        </Match>
                    </Switch>
                </div>
                <Show when={hasRail() && !isFull()}>
                    <aside class={styles.rail}>
                        <Show when={shown() !== "today" && !props.overview.fresh}>
                            <Quests
                                overview={props.overview}
                                lesson={
                                    nextStep(nextUp(props.overview.learning, props.plans), props.plans)
                                        .activity
                                }
                                onClaim={props.onClaim}
                                onClaimAll={props.onClaimAll}
                                swapFor={props.swapFor}
                                onSwap={props.onSwap}
                                onStart={props.onStart}
                                onOpen={props.onOpen}
                            />
                        </Show>
                        <GoalCard
                            overview={props.overview}
                            prefs={props.prefs}
                            onOpen={() => props.onOpen("goal")}
                        />
                    </aside>
                </Show>
                <Show when={props.kept.length > 0}>
                    <ChestLine
                        chests={props.kept}
                        onOpen={(chests) => {
                            props.onKeptSeen();
                            props.onChests(chests);
                        }}
                        onGone={props.onKeptSeen}
                    />
                </Show>
            </div>
        </div>
    );
}
