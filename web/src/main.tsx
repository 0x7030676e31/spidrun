import { dayKeyFor } from "@spidrun/core";
import { render } from "solid-js/web";

import { App, type Where } from "./App";
import { openAccount } from "./account/account";
import { browserTabs } from "./account/live";
import { openStore } from "./account/store";
import { steadyClock } from "./lib/clock";
import { watchFocusRing } from "./lib/focusRing";
import { readAddress } from "./lib/links";
import { log } from "./lib/log";
import { goAway } from "./lib/motion";
import { startNative } from "./lib/native";
import { forgetOldApp } from "./lib/oldApp";
import { loadPi } from "./lib/pi";
import { isNative } from "./lib/platform";
import { watchPresses } from "./lib/press";
import { afterWelcome, goToWelcome } from "./lib/welcome";
import { Failed } from "./screens/Failed";
import "./styles/global.scss";

import { startTrial } from "../site/tryIt";
import { deviceIdentity } from "./sync/deviceIdentity";
import { type Leaving, openMembership, watchPerson } from "./sync/membership";
import type { Sync } from "./sync/sync";
import "../site/_content.scss";

const found = document.getElementById("root");

if (!found) {
    throw new Error("Missing #root element");
}

const root: HTMLElement = found;

const BEGINNING: Where = { tab: "today", place: null };
let where = BEGINNING;
let isShown = false;

/** Opens the record of whoever plays and shows the app. Signing in and out begin here again. */
async function start(why?: Leaving): Promise<void> {
    log(
        "start",
        () => `${__APP_VERSION__}, ${__APP_COMMIT__}${why ? `, again because the account was ${why}` : ""}`,
    );

    const now = steadyClock();
    let clear = (): void => {};

    try {
        const pi = await loadPi();
        const dev = __DEV_UI__ ? await (await import("./dev/start")).startDev(now()) : null;
        where = { ...(dev?.where ?? (why ? BEGINNING : where)) };
        const member = openMembership({
            identity: dev?.identity ?? deviceIdentity(),
            names: dev?.names,
            restart: (again) => {
                void goAway(root).then((back) => {
                    if (again === "left" && !isNative() && !dev) {
                        goToWelcome();
                        return;
                    }

                    clear();
                    void start(again).then(back);
                });
            },
        });
        const record = await member.record();
        const store = openStore(record);
        let sync: Sync | null = null;
        const account = await openAccount({
            store,
            live: browserTabs(record),
            pi,
            now,
            id: () => crypto.randomUUID(),
            random: Math.random,
            day: (at = now()) => dayKeyFor(new Date(at), 0),
            changed: () => void sync?.send(),
            post: (make) => sync?.post(make) ?? null,
        });
        sync = member.keep(store, account.receive);

        const clearApp = render(
            () => (
                <App
                    account={account}
                    member={member}
                    sync={sync}
                    pi={pi}
                    now={now}
                    where={where}
                    left={why ?? null}
                    root={root}
                />
            ),
            root,
        );
        const clearDev = dev?.show(account, pi);
        clear = () => {
            clearApp();
            clearDev?.();
        };
    } catch (error) {
        console.error("could not start", error);

        clear = render(
            () => (
                <Failed
                    onRetry={() => {
                        clear();
                        void start();
                    }}
                />
            ),
            root,
        );
    }

    if (isNative() && !isShown) {
        startNative();
    }

    isShown = true;
}

watchPerson(() => location.reload());
forgetOldApp();
watchPresses();
watchFocusRing();
readAddress();
afterWelcome(
    (way) => {
        where = { ...BEGINNING, place: way === "sign-in" ? "account" : null };
        void start();
    },
    (welcome) => {
        const trial = welcome.querySelector<HTMLElement>("[data-try]");

        return trial === null ? () => {} : startTrial(trial);
    },
);
