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
