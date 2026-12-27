import type { Overview } from "@spidrun/core";
import { For } from "solid-js";

import type { SyncWords } from "../../lib/syncWords";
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
            <p class={styles.logo} aria-hidden="true">
                <img src="/favicon.svg" width="36" height="36" alt="" />
                <span>
                    s<i>pi</i>drun
                </span>
            </p>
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
