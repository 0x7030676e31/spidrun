import type { Overview } from "@spidrun/core";
import { For, Show } from "solid-js";

import { hasFront } from "../../lib/platform";
import type { SyncWords } from "../../lib/syncWords";
import { FRONT } from "../../lib/welcome";
import { About } from "../../ui/About";
import { GearIcon } from "../../ui/icons";
import { Portrait, profileLabel } from "../../ui/TopBar";
import { type Place, TABS, type Tab } from "./Home";
import styles from "./Sidebar.module.scss";

type Item = Tab | "profile" | "settings";

/** What a page or a screen belongs to. The ones that aren't here were opened from the profile. */
const BELONGS: { readonly [At in Place]?: Item | null } = {
    streak: null,
    settings: "settings",
    howto: "settings",
    keyboard: "settings",
    known: "learn",
    free: "ranked",
    review: "ranked",
    sequence: "ranked",
    digits: "ranked",
};

interface SidebarProps {
    tab: Tab;
    /** Shown instead of the tab. */
    place: Place | null;
    overview: Overview;
    sync: SyncWords | null;
    onTab: (tab: Tab) => void;
    onOpen: (place: "profile" | "settings") => void;
}

const logo = () => (
    <>
        <img src="/favicon.svg" width="36" height="36" alt="" />
        <span aria-hidden="true">
            s<i>pi</i>drun
        </span>
    </>
);

/** On a wide window: the way to every page. It stays while they change. */
export function Sidebar(props: SidebarProps) {
    const current = (): Item | null =>
        props.place === null
            ? props.tab
            : props.place in BELONGS
              ? (BELONGS[props.place] ?? null)
              : "profile";
    const markOf = (item: Item) => (current() === item ? "page" : undefined);

    return (
        <nav class={styles.bar} aria-label="Main">
            <Show when={hasFront()} fallback={<p class={styles.logo}>{logo()}</p>}>
                <a class={styles.logo} href={FRONT} aria-label="Spidrun's front page">
                    {logo()}
                </a>
            </Show>
            <For each={TABS}>
                {(tab) => (
                    <button type="button" aria-current={markOf(tab.id)} onClick={() => props.onTab(tab.id)}>
                        {tab.icon()}
                        {tab.name}
                    </button>
                )}
            </For>
            <button
                type="button"
                class={styles.profile}
                aria-current={markOf("profile")}
                aria-label={profileLabel(props.overview, props.sync)}
                onClick={() => props.onOpen("profile")}
            >
                <Portrait overview={props.overview} sync={props.sync} />
                Profile
            </button>
            <button type="button" aria-current={markOf("settings")} onClick={() => props.onOpen("settings")}>
                <GearIcon />
                Settings
            </button>
            <div class={styles.about}>
                <About />
            </div>
        </nav>
    );
}
