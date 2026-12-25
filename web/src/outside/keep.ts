import type { Worn } from "@spidrun/core";
import { createEffect, createMemo, on, onCleanup, onMount } from "solid-js";

import type { Account } from "../account/account";
import { log } from "../lib/log";
import { theme } from "../lib/settings";
import { type Feed, feedOf, type Known, type Wanted } from "./feed";
import { gemPicture, otherPictures, rhoPictures } from "./pictures";
import { type OutsidePlugin, outside } from "./plugin";
import { canRemind, lookAtPermission, remindAt, remindsDaily, remindsStreak } from "./reminders";

/** Long enough for all that a finished run changes. */
const SETTLES = 800;

export const known = (account: Account): Known => ({ ...account.everything(), overview: account.overview() });

function wanted({ runs }: Known): Wanted {
    const may = canRemind() === "yes";

    return { daily: may && remindsDaily() ? remindAt(runs) : null, streak: may && remindsStreak() };
}

export const feedNow = (account: Account): Feed => {
    const now = known(account);

    return feedOf(now, theme(), wanted(now));
};

const failed = (error: unknown): void => console.warn("could not reach the phone's home screen", error);

function follow(account: Account, plugin: OutsidePlugin): void {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let saved = "";

    const save = (): void => {
        clearTimeout(timer);
        timer = undefined;
        const feed = JSON.stringify(feedNow(account));

        if (feed !== saved) {
            saved = feed;
            log("phone", () => `widgets, reminders and shortcuts are told, ${feed.length} characters`);
            plugin.saveFeed({ feed }).catch(failed);
        }
    };

    createEffect(
        on([account.everything, account.overview, theme, canRemind, remindsDaily, remindsStreak], () => {
            clearTimeout(timer);
            timer = setTimeout(save, SETTLES);
        }),
    );

    const draw = async (make: () => Promise<Record<string, string>>): Promise<void> => {
        try {
            await plugin.savePictures({ pictures: await make() });
        } catch (error) {
            failed(error);
        }
    };
    const level = createMemo(() => account.overview().level.level);
    const worn = createMemo(account.worn, undefined, {
        equals: (a: Worn, b: Worn) => JSON.stringify(a) === JSON.stringify(b),
    });

    createEffect(on(level, (now) => void draw(() => gemPicture(now))));
    createEffect(on(worn, (now) => void draw(() => rhoPictures(now))));

    // The app can be put away before the timer, and then Android may stop it.
    const notice = (): void => {
        if (document.visibilityState === "hidden") {
            save();
        } else {
            void lookAtPermission();
        }
    };

    onMount(() => {
        void draw(otherPictures);
        void lookAtPermission();
        document.addEventListener("visibilitychange", notice);
    });
    onCleanup(() => {
        clearTimeout(timer);
        document.removeEventListener("visibilitychange", notice);
    });
}

/** Keeps widgets, reminders and the icon's shortcuts up to date, and opens what is tapped there. */
export function startOutside(account: Account, open: (route: string) => void): void {
    const plugin = outside();

    if (!plugin) {
        return;
    }

    follow(account, plugin);

    onMount(() => {
        const listening = plugin.addListener("route", ({ route }) => open(route));
        void plugin.askedRoute().then(({ route }) => route && open(route), failed);
        onCleanup(() => void listening.then(({ remove }) => remove(), failed));
    });
}
