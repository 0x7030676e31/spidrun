import { useNavigate } from "@solidjs/router";
import { goalProgress, masteredChunks, normalizeGoal, totalDigits } from "@spidrun/core";
import { createMemo, createSignal, For, type JSX, Show } from "solid-js";

import Character from "../components/Character/Character";
import Icon from "../components/Icon/Icon";
import { signOutUser } from "../lib/auth";
import { displayNameOf } from "../lib/displayName";
import { saveOptional } from "../lib/optionalNumber";
import { useAppState } from "../state/AppState";
import styles from "./Profile.module.scss";

const PROVIDER_NAMES = { google: "Google", github: "GitHub" } as const;

export default function Profile(): JSX.Element {
    const app = useAppState();
    const navigate = useNavigate();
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

    const [editing, setEditing] = createSignal(false);
    const [goalMessage, setGoalMessage] = createSignal<string | null>(null);
    const [signOutError, setSignOutError] = createSignal<string | null>(null);
    let goalInput: HTMLInputElement | undefined;

    const saveGoal = (): void => {
        if (goalInput === undefined) {
            return;
        }

        saveOptional(
            goalInput,
            normalizeGoal,
            (value) => {
                app.updateProfile({ goal: value });
                setEditing(false);
            },
            "Goal must be a positive number",
            setGoalMessage,
            app.profile().goal,
        );
    };

    const signOut = async (): Promise<void> => {
        const h = app.handles;

        if (h === null) {
            return;
        }

        try {
            await signOutUser(h);
            navigate("/signin");
        } catch (cause) {
            setSignOutError(cause instanceof Error ? cause.message : "Sign-out failed");
        }
    };

    const prompt = (label: string): JSX.Element => (
        <button type="button" class={styles.prompt} onClick={() => setEditing(true)}>
            {label}
        </button>
    );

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
                <Show
                    when={!editing()}
                    fallback={
                        <form
                            class={styles.editor}
                            onSubmit={(event) => {
                                event.preventDefault();
                                saveGoal();
                            }}
                        >
                            <label>
                                Goal (digits, blank for none)
                                <input
                                    ref={goalInput}
                                    type="number"
                                    inputmode="numeric"
                                    value={app.profile().goal ?? ""}
                                />
                            </label>
                            <div class={styles.editorActions}>
                                <button type="submit" class={styles.save}>
                                    Save
                                </button>
                                <button type="button" onClick={() => setEditing(false)}>
                                    Cancel
                                </button>
                            </div>
                            <Show when={goalMessage()}>
                                {(text) => <p class={styles.message}>{text()}</p>}
                            </Show>
                        </form>
                    }
                >
                    <Show when={goal()} fallback={prompt("Set a goal")}>
                        {(g) => (
                            <>
                                <p class={styles.target}>{g().target} digits</p>
                                <GoalBar label="Best" percent={g().bestPct} />
                                <GoalBar label="Chunks mastered" percent={g().chunksPct} />
                                <Show
                                    when={g().remaining > 0}
                                    fallback={prompt("Goal reached, set a new one")}
                                >
                                    <p class={styles.remaining}>{g().remaining} digits to go</p>
                                    {prompt("Change goal")}
                                </Show>
                            </>
                        )}
                    </Show>
                </Show>
            </section>

            <Show when={!guest()}>
                <section class={styles.account}>
                    <button type="button" disabled={app.handles === null} onClick={signOut}>
                        Sign out
                    </button>
                    <Show when={signOutError()}>{(text) => <p class={styles.message}>{text()}</p>}</Show>
                </section>
            </Show>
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
