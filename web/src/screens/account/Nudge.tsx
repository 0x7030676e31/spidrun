import type { Run } from "@spidrun/core";
import { createSignal, onMount } from "solid-js";

import { clockTime } from "../../lib/format";
import { comeIn, isCalm } from "../../lib/motion";
import { mayRemind, remindAt, setRemindsDaily, setRemindsStreak } from "../../outside/reminders";
import { Button } from "../../ui/Button";
import { onKey } from "../../ui/onKey";
import { Rho } from "../../ui/Rho";
import styles from "./Invite.module.scss";

/** Asked once, when there is a streak to keep. Android's own question comes after a yes. */
export function NudgePage(props: { runs: readonly Run[]; onDone: () => void }) {
    let rho!: HTMLDivElement;
    let words!: HTMLDivElement;
    let foot!: HTMLDivElement;
    const [isAsking, setAsking] = createSignal(false);

    onMount(() => {
        if (!isCalm()) {
            rho.animate(
                [
                    { opacity: 0, transform: "translateY(36px) scale(0.78)" },
                    { opacity: 1, transform: "translateY(-8px) scale(1.03)", offset: 0.55 },
                    { transform: "scale(1.02, 0.97)", offset: 0.78 },
                    { transform: "none" },
                ],
                { duration: 640, fill: "backwards", easing: "ease-out" },
            );
        }

        comeIn(words, 260);
        comeIn(foot, 420, "translateY(18px)");
    });

    onKey((event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            props.onDone();
        }
    });

    const accept = async (): Promise<void> => {
        if (isAsking()) {
            return;
        }

        setAsking(true);

        if (await mayRemind()) {
            setRemindsDaily(true);
            setRemindsStreak(true);
        }

        props.onDone();
    };

    return (
        <main class={styles.page}>
            <div class={styles.middle}>
                <div ref={rho} class={styles.rho}>
                    <Rho mood="waving" />
                </div>
                <div ref={words}>
                    <h1>Want a reminder?</h1>
                    <p>
                        At {clockTime(remindAt(props.runs))} on days you haven't played yet, and late in the
                        evening when your streak is about to end.
                    </p>
                </div>
            </div>
            <div ref={foot} class={styles.foot}>
                <Button kind="main" onClick={() => void accept()}>
                    Remind me
                </Button>
                <Button kind="quiet" onClick={() => props.onDone()}>
                    Not now
                </Button>
            </div>
        </main>
    );
}
