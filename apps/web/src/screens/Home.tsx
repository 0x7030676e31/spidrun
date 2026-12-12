import { A } from "@solidjs/router";
import { type JSX, Show } from "solid-js";

import Icon from "../components/Icon/Icon";
import { useAppState } from "../state/AppState";
import styles from "./Home.module.scss";

export default function Home(): JSX.Element {
    const app = useAppState();

    const links = (): [string, string][] => [
        ["Ranked", "/ranked"],
        ["Challenge", "/challenge"],
        ["Practice", "/practice"],
        ["Learn", `/chunks/${app.profile().frontier}`],
        ["Sequence", "/sequence"],
        ["Review", "/review"],
        ["Chunks", "/chunks"],
        ["Reference", "/reference"],
        ["Settings", "/settings"],
    ];

    return (
        <div class={styles.home}>
            <header class={styles.top}>
                <span class={styles.wordmark}>spidrun</span>
                <Show when={app.user()?.isAnonymous === true}>
                    <div class={styles.banner}>
                        <span>Signed in as guest, sign in to sync</span>
                        <A href="/signin">Sign in</A>
                    </div>
                </Show>
            </header>

            <div class={styles.stats}>
                <section class={styles.streak} aria-label="Streak">
                    <span class={styles.flame} data-lit={app.streak().current > 0 ? "" : undefined}>
                        <Icon name="flame" size={36} stroke={2.25} />
                    </span>
                    <span class={styles.figure}>{app.streak().current}</span>
                    <span class={styles.muted}>day streak</span>
                </section>
                <div class={styles.stat}>
                    <span class={styles.figure}>{app.streak().freezes}</span>
                    <span class={styles.muted}>freezes held</span>
                </div>
                <div class={styles.stat}>
                    <span class={styles.figure}>{app.threshold()}</span>
                    <span class={styles.muted}>digit threshold</span>
                </div>
            </div>

            <section class={styles.today} aria-label="Today">
                <Show
                    when={app.todaySummary().done}
                    fallback={<span class={styles.todayTitle}>Not done today</span>}
                >
                    <span class={`${styles.todayTitle} ${styles.done}`}>Done today</span>
                </Show>
                <Show
                    when={app.todaySummary().bestRanked}
                    fallback={<span class={styles.muted}>No ranked run today</span>}
                >
                    {(best) => (
                        <span>
                            {best().digits} digits, {best().livesLeft} lives left
                        </span>
                    )}
                </Show>
                <span class={styles.muted}>
                    {app.todaySummary().challengePassed ? "Challenge passed" : "Challenge not passed"}
                </span>
            </section>

            <nav class={styles.nav} aria-label="Modes">
                {links().map(([label, href], i) => (
                    <A href={href} data-variant={i === 0 ? "primary" : undefined}>
                        {label}
                    </A>
                ))}
            </nav>
        </div>
    );
}
