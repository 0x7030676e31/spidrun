import { A, useLocation } from "@solidjs/router";
import { goalProgress } from "@spidrun/core";
import {
    createMemo,
    createSignal,
    For,
    type JSX,
    onCleanup,
    onMount,
    type ParentProps,
    Show,
} from "solid-js";

import { onAppResume } from "../../lib/appResume";
import { compactCount } from "../../lib/compact";
import { displayNameOf } from "../../lib/displayName";
import { APK_URL } from "../../lib/download";
import { isAndroidBrowser, isNative } from "../../lib/platform";
import { useUiFeedback } from "../../lib/uiFeedback";
import { latestVersion } from "../../lib/updates";
import { APP_VERSION } from "../../lib/version";
import { useAppState } from "../../state/AppState";
import Badge from "../Badge/Badge";
import { createBadgeUp } from "../Badge/createBadgeUp";
import Character from "../Character/Character";
import GoalBar from "../GoalBar/GoalBar";
import Icon, { type IconName } from "../Icon/Icon";
import InstallBanner from "../InstallBanner/InstallBanner";
import LogoMark from "../Logo/LogoMark";
import SourceLinks from "../SourceLinks/SourceLinks";
import UpdateBanner from "../UpdateBanner/UpdateBanner";
import styles from "./Shell.module.scss";

interface Tab {
    label: string;
    href: string;
    icon: IconName;
    end: boolean;
}

const TABS: Tab[] = [
    { label: "Today", href: "/", icon: "home", end: true },
    { label: "Train", href: "/train", icon: "dumbbell", end: false },
    { label: "Learn", href: "/chunks", icon: "map", end: false },
    { label: "Reference", href: "/reference", icon: "book-open", end: false },
    { label: "Stats", href: "/stats", icon: "chart-column", end: false },
];

/**
 * Frame for the tab screens. One DOM for every width, restyled by CSS:
 * phones get the top bar and bottom tabs, desktops a sidebar and a right rail.
 */
export default function Shell(p: ParentProps): JSX.Element {
    const app = useAppState();
    const badgeUp = createBadgeUp(app);
    const location = useLocation();
    const feedback = useUiFeedback();
    const guest = (): boolean => app.user()?.isAnonymous === true;
    const onTab = (tab: Tab): boolean =>
        tab.end ? location.pathname === tab.href : location.pathname.startsWith(tab.href);

    // Navigating to the URL already shown does nothing, so scroll ourselves when it's this page.
    const scrollToCalendar = (): void => {
        if (location.pathname === "/stats") {
            document.getElementById("calendar")?.scrollIntoView({ block: "start" });
        }
    };

    const levelFill = (): number => app.level().into / app.level().needed;

    // The rail's profile card sticks just below the stats card, whose height depends on its content and fonts.
    let topbar: HTMLElement | undefined;
    const [topbarHeight, setTopbarHeight] = createSignal<number | null>(null);

    onMount(() => {
        if (topbar === undefined || typeof ResizeObserver === "undefined") {
            return;
        }

        const element = topbar;
        const observer = new ResizeObserver(() => setTopbarHeight(element.offsetHeight));

        observer.observe(element);
        onCleanup(() => observer.disconnect());
    });

    const goal = createMemo(() => {
        const target = app.profile().goal;

        return target === null
            ? null
            : { target, ...goalProgress(app.allTimeBest(), target, app.completedChunks()) };
    });

    return (
        <div
            class={styles.shell}
            style={{ "--topbar-height": topbarHeight() === null ? undefined : `${topbarHeight()}px` }}
        >
            <header ref={topbar} class={styles.topbar} data-topbar>
                <div class={styles.stats}>
                    <A
                        class={styles.stat}
                        href="/stats#calendar"
                        onClick={scrollToCalendar}
                        data-stat="streak"
                        data-lit={app.todaySummary().done ? "" : undefined}
                        aria-label={`Streak ${app.streak().current} days`}
                    >
                        <Icon name="flame" size={22} stroke={2.25} />
                        {compactCount(app.streak().current)}
                    </A>
                    <span
                        class={styles.stat}
                        role="img"
                        data-stat="freezes"
                        aria-label={`${app.streak().freezes} streak freezes`}
                    >
                        <Icon name="snowflake" size={22} />
                        {app.streak().freezes}
                    </span>
                    <span
                        class={styles.stat}
                        role="img"
                        data-stat="decimals"
                        aria-label={`${app.decimals()} decimals`}
                    >
                        <Icon name="coins" size={22} />
                        {compactCount(app.decimals())}
                    </span>
                    <A
                        class={styles.stat}
                        href="/stats"
                        data-stat="best"
                        aria-label={`Best ranked run ${app.allTimeBest()} digits`}
                    >
                        <Icon name="trophy" size={22} />
                        {compactCount(app.allTimeBest())}
                    </A>
                </div>
                <A
                    class={styles.account}
                    data-account
                    href="/profile"
                    aria-label={guest() ? "Profile, sign in to sync" : "Profile"}
                >
                    <span
                        class={styles.levelRing}
                        data-level-ring
                        role="progressbar"
                        aria-label={`Level ${app.level().level}, ${app.level().into} of ${app.level().needed} XP`}
                        aria-valuemin={0}
                        aria-valuemax={app.level().needed}
                        aria-valuenow={app.level().into}
                        style={{ "--fill": String(levelFill()) }}
                    />
                    <Character size={32} look={app.profile().look} />
                    <span class={styles.levelNumber} data-level-number>
                        {app.level().level}
                    </span>
                    <Show when={badgeUp()} keyed>
                        {(award) => (
                            <span class={styles.badgeAward} aria-hidden="true">
                                <Badge level={award.level} size={42} celebrate={award.change} />
                            </span>
                        )}
                    </Show>
                    <Show when={guest()}>
                        <span class={styles.dot} />
                    </Show>
                </A>
            </header>

            <main class={styles.content}>
                <Show when={isNative()}>
                    <UpdateBanner current={APP_VERSION} latest={latestVersion} onResume={onAppResume} />
                </Show>
                <Show when={!isNative() && isAndroidBrowser()}>
                    <InstallBanner />
                </Show>
                {p.children}
            </main>

            <Show when={location.pathname !== "/profile"}>
                <A class={styles.railProfile} data-rail-profile href="/profile">
                    <span class={styles.railWho}>
                        <Character size={48} look={app.profile().look} />
                        <span>
                            <strong>{displayNameOf(app.user())}</strong>
                            <Show when={guest()}>
                                <span class={styles.railNudge}>Sign in to sync</span>
                            </Show>
                        </span>
                    </span>
                    <span class={styles.railLevel} data-rail-level>
                        <Badge celebrate={badgeUp()?.change} level={app.level().level} size={40} />
                        <span class={styles.railLevelText}>
                            <span>
                                <strong>Level {app.level().level}</strong>
                                <span class={styles.railXp}>
                                    {app.level().into} / {app.level().needed} XP
                                </span>
                            </span>
                            <span class={styles.railLevelTrack} style={{ "--fill": String(levelFill()) }} />
                        </span>
                    </span>
                    <Show when={goal()} fallback={<span class={styles.railNudge}>Set a goal</span>}>
                        {(g) => <GoalBar label={`Goal ${g().target}`} percent={g().bestPct} />}
                    </Show>
                </A>
            </Show>

            <nav class={styles.tabbar} data-tabbar aria-label="Main">
                <a
                    class={styles.wordmark}
                    data-wordmark
                    href={isNative() ? undefined : "/?welcome"}
                    // A full page load: the welcome is decided in index.html, before the app starts.
                    rel="external"
                    aria-label="Spidrun"
                >
                    <LogoMark size={34} />
                    <span>
                        s
                        <span class={styles.pi} data-pi>
                            pi
                        </span>
                        drun
                    </span>
                </a>
                <For each={TABS}>
                    {(tab) => (
                        <A
                            class={styles.tab}
                            href={tab.href}
                            end={tab.end}
                            onClick={() => {
                                if (!onTab(tab)) {
                                    feedback?.tab();
                                }
                            }}
                        >
                            <Icon name={tab.icon} size={24} />
                            <span>{tab.label}</span>
                        </A>
                    )}
                </For>
                <Show when={!isNative()}>
                    <a class={styles.sideApp} data-side-app href={APK_URL}>
                        <Icon name="smartphone" size={24} />
                        <span>Get the app</span>
                    </a>
                </Show>
                <A class={styles.sideProfile} href="/profile">
                    <Character size={28} look={app.profile().look} />
                    <span>Profile</span>
                </A>
                <SourceLinks class={styles.sideFooter} app={false} />
            </nav>
        </div>
    );
}
