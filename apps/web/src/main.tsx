import { dayKeyFor } from "@spidrun/core";
import { render } from "solid-js/web";

import { App } from "./App";
import { openAccount } from "./account/account";
import { browserTabs } from "./account/live";
import { openStore } from "./account/store";
import { steadyClock } from "./lib/clock";
import { watchFocusRing } from "./lib/focusRing";
import { startNative } from "./lib/native";
import { forgetOldApp } from "./lib/oldApp";
import { loadPi } from "./lib/pi";
import { isNative } from "./lib/platform";
import { watchPresses } from "./lib/press";
import { afterWelcome } from "./lib/welcome";
import { Failed } from "./screens/Failed";
import "./styles/global.scss";
import { startTrial } from "../site/tryIt";
import "../site/_content.scss";

/** The device's record for whoever plays before signing in. */
const GUEST = "spidrun/guest";

const found = document.getElementById("root");

if (!found) {
    throw new Error("Missing #root element");
}

const root: HTMLElement = found;

async function start(): Promise<void> {
    const now = steadyClock();

    try {
        const pi = await loadPi();
        const dev = __DEV_UI__ ? await (await import("./dev/start")).startDev(now()) : null;
        const record = dev?.record ?? GUEST;
        const account = await openAccount({
            store: openStore(record),
            live: browserTabs(record),
            pi,
            now,
            id: () => crypto.randomUUID(),
            random: Math.random,
            day: (at = now()) => dayKeyFor(new Date(at), 0),
        });

        render(
            () => <App account={account} pi={pi} now={now} tab={dev?.tab} place={dev?.place} root={root} />,
            root,
        );
        dev?.show(account, pi);
    } catch (error) {
        console.error("could not start", error);

        const clear = render(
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

    if (isNative()) {
        startNative();
    }
}

forgetOldApp();
watchPresses();
watchFocusRing();
afterWelcome(
    () => void start(),
    (welcome) => {
        const trial = welcome.querySelector<HTMLElement>("[data-try]");

        return trial === null ? () => {} : startTrial(trial);
    },
);
