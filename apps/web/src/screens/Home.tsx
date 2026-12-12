import { A } from "@solidjs/router";
import { type JSX, Show } from "solid-js";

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
            <Show when={app.user()?.isAnonymous === true}>
                <div class={styles.banner}>
                    <span>Signed in as guest, sign in to sync</span>
                    <A href="/signin">Sign in</A>
                </div>
            </Show>

            <div class={styles.stats}>
                <section class={styles.stat} aria-label="Streak">
                    <span class={styles.streak}>
                        <span aria-hidden="true">🔥</span> {app.streak().current}
                    </span>
                    <span class={styles.muted}>day streak</span>
                </section>
                <div class={styles.stat}>
                    <span>{app.streak().freezes}</span>
                    <span class={styles.muted}>freezes held</span>
                </div>
                <div class={styles.stat}>
                    <span>{app.threshold()} digits</span>
                    <span class={styles.muted}>threshold</span>
                </div>
            </div>

            <section class={styles.stat} aria-label="Today">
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
                <span>
                    {app.todaySummary().challengePassed ? "Challenge passed" : "Challenge not passed"}
                </span>
                <Show
                    when={app.todaySummary().done}
                    fallback={<span class={styles.muted}>Not done today</span>}
                >
                    <span class={styles.done}>Done today</span>
                </Show>
            </section>

            <nav class={styles.nav} aria-label="Modes">
                {links().map(([label, href]) => (
                    <A href={href}>{label}</A>
                ))}
            </nav>
        </div>
    );
}
