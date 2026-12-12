import { goalProgress, masteredChunks, totalDigits } from "@spidrun/core";
import { createMemo, For, type JSX, Show } from "solid-js";

import Character from "../components/Character/Character";
import Icon from "../components/Icon/Icon";
import { displayNameOf } from "../lib/displayName";
import { useAppState } from "../state/AppState";
import styles from "./Profile.module.scss";

const PROVIDER_NAMES = { google: "Google", github: "GitHub" } as const;

export default function Profile(): JSX.Element {
    const app = useAppState();
    const guest = (): boolean => app.user()?.isAnonymous !== false;

    const signedInWith = (): string => {
        const provider = app.user()?.provider ?? null;

        return provider === null ? "Signed in" : `Signed in with ${PROVIDER_NAMES[provider]}`;
    };

    const stats = createMemo(() => [
        { key: "best", label: "Best", value: app.allTimeBest() },
        { key: "streak", label: "Streak", value: app.streak().current },
        { key: "longest", label: "Longest streak", value: app.streak().longest },
        { key: "total", label: "Digits typed", value: totalDigits(app.runs()) },
        { key: "mastered", label: "Chunks mastered", value: masteredChunks(app.chunks()) },
        { key: "frontier", label: "Learning chunk", value: app.profile().frontier },
    ]);

    const goal = createMemo(() => {
        const target = app.profile().goal;

        return target === null ? null : { target, ...goalProgress(app.allTimeBest(), target, app.chunks()) };
    });

    return (
        <div class={styles.profile}>
            <header class={styles.header}>
                <Character size={96} />
                <div class={styles.who}>
                    <h1>{displayNameOf(app.user())}</h1>
                    <Show
                        when={!guest()}
                        fallback={
                            <a class={styles.signIn} href="/signin">
                                Sign in to keep your runs
                            </a>
                        }
                    >
                        <p class={styles.provider}>{signedInWith()}</p>
                    </Show>
                </div>
                <a class={styles.settings} href="/settings" aria-label="Settings">
                    <Icon name="settings" size={22} />
                </a>
            </header>

            <dl class={styles.stats}>
                <For each={stats()}>
                    {(item) => (
                        <div data-stat={item.key}>
                            <dt>{item.label}</dt>
                            <dd>{item.value}</dd>
                        </div>
                    )}
                </For>
            </dl>

            <section class={styles.goal}>
                <h2>Goal</h2>
                <Show when={goal()} fallback={<p class={styles.prompt}>Set a goal</p>}>
                    {(g) => (
                        <>
                            <p class={styles.target}>{g().target} digits</p>
                            <GoalBar label="Best" percent={g().bestPct} />
                            <GoalBar label="Chunks mastered" percent={g().chunksPct} />
                            <Show
                                when={g().remaining > 0}
                                fallback={<p class={styles.prompt}>Goal reached, set a new one</p>}
                            >
                                <p class={styles.remaining}>{g().remaining} digits to go</p>
                            </Show>
                        </>
                    )}
                </Show>
            </section>
        </div>
    );
}

function GoalBar(p: { label: string; percent: number }): JSX.Element {
    return (
        <div class={styles.bar} data-goal-bar data-percent={p.percent}>
            <span class={styles.barLabel}>
                {p.label}
                <span>{p.percent}%</span>
            </span>
            <span class={styles.track}>
                <span class={styles.fill} style={{ width: `${p.percent}%` }} />
            </span>
        </div>
    );
}
