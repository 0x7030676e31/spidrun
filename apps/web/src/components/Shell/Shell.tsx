import { A } from "@solidjs/router";
import { For, type JSX, type ParentProps, Show } from "solid-js";

import { useAppState } from "../../state/AppState";
import Character from "../Character/Character";
import Icon, { type IconName } from "../Icon/Icon";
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
];

/** Frame for the tab screens: daily stats and the account on top, the tabs at the bottom. */
export default function Shell(p: ParentProps): JSX.Element {
    const app = useAppState();
    const guest = (): boolean => app.user()?.isAnonymous === true;

    return (
        <div class={styles.shell}>
            <header class={styles.topbar} data-topbar>
                <div class={styles.stats}>
                    <span
                        class={styles.stat}
                        role="img"
                        data-stat="streak"
                        data-lit={app.streak().current > 0 ? "" : undefined}
                        aria-label={`Streak ${app.streak().current} days`}
                    >
                        <Icon name="flame" size={22} stroke={2.25} />
                        {app.streak().current}
                    </span>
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
                        data-stat="threshold"
                        aria-label={`Today's threshold ${app.threshold()} digits`}
                    >
                        <Icon name="target" size={22} />
                        {app.threshold()}
                    </span>
                </div>
                <A
                    class={styles.account}
                    href="/profile"
                    aria-label={guest() ? "Profile, sign in to sync" : "Profile"}
                >
                    <Character size={32} />
                    <Show when={guest()}>
                        <span class={styles.dot} />
                    </Show>
                </A>
            </header>

            <main class={styles.content}>{p.children}</main>

            <nav class={styles.tabbar} data-tabbar aria-label="Main">
                <For each={TABS}>
                    {(tab) => (
                        <A class={styles.tab} href={tab.href} end={tab.end}>
                            <Icon name={tab.icon} size={24} />
                            <span>{tab.label}</span>
                        </A>
                    )}
                </For>
            </nav>
        </div>
    );
}
