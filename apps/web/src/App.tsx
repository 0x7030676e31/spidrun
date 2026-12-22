import type { PiDigits } from "@spidrun/core";
import { createEffect, createSignal, Match, on, onCleanup, onMount, Switch } from "solid-js";

import type { Account } from "./account/account";
import { wait } from "./lib/motion";
import { Hello } from "./screens/Hello";
import { Ranked } from "./screens/Ranked";
import { Result } from "./screens/result/Result";
import { RunScreen } from "./screens/run/RunScreen";

/** How long the last digit stays before the run makes room for its result. */
const LAST_LOOK = 520;
const FADE = 130;

/** Which screen shows follows from the account; only the pauses between them are kept here. */
export function App(props: { account: Account; pi: PiDigits; now: () => number }) {
    const { account } = props;
    const [greeted, setGreeted] = createSignal(account.overview().best.ranked > 0);
    const [leaving, setLeaving] = createSignal(false);
    const [showing, setShowing] = createSignal(account.outcome() !== null);

    createEffect(
        on(
            account.outcome,
            async (outcome) => {
                if (outcome === null) {
                    setShowing(false);
                    setLeaving(false);
                    return;
                }

                await wait(LAST_LOOK);
                setLeaving(true);
                await wait(FADE);
                setShowing(true);
            },
            { defer: true },
        ),
    );

    onMount(() => {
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

    const start = (): void => {
        setGreeted(true);
        account.begin({ mode: "ranked" });
    };

    return (
        <Switch fallback={<Ranked overview={account.overview()} onStart={start} />}>
            <Match when={showing() && account.outcome()} keyed>
                {(outcome) => (
                    <Result
                        outcome={outcome}
                        pi={props.pi}
                        unsaved={account.unsaved()}
                        onSaveAgain={() => void account.saveAgain()}
                        onAgain={start}
                        onDone={account.close}
                    />
                )}
            </Match>
            <Match when={account.session()}>
                {(session) => (
                    <RunScreen
                        session={session()}
                        pi={props.pi}
                        now={props.now}
                        leaving={leaving()}
                        onDigit={account.type}
                        onEnd={() => void account.end()}
                    />
                )}
            </Match>
            <Match when={!greeted()}>
                <Hello onStart={start} />
            </Match>
        </Switch>
    );
}
