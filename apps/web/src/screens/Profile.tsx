import { useNavigate } from "@solidjs/router";
import {
    bestChunks,
    buyFreeze,
    buyLook,
    freezeOffer,
    goalProgress,
    LOOKS,
    type LookId,
    MASTERY_TIERS,
    normalizeGoal,
    ownsLook,
    totalDigits,
} from "@spidrun/core";
import { createMemo, createSignal, For, type JSX, Show } from "solid-js";

import Badge from "../components/Badge/Badge";
import { createBadgeUp } from "../components/Badge/createBadgeUp";
import Character from "../components/Character/Character";
import Fold from "../components/Fold/Fold";
import GoalBar from "../components/GoalBar/GoalBar";
import Icon from "../components/Icon/Icon";
import { MasteryCollection } from "../components/MasteryMedal/Rewards";
import Modal from "../components/Modal/Modal";
import WidgetsSection, { WIDGET_COUNT } from "../components/WidgetsSection/WidgetsSection";
import { signOutUser } from "../lib/auth";
import { displayNameOf } from "../lib/displayName";
import { signOutNative } from "../lib/nativeAuth";
import { saveOptional } from "../lib/optionalNumber";
import { isNative } from "../lib/platform";
import { useAppState } from "../state/AppState";
import styles from "./Profile.module.scss";

const PROVIDER_NAMES = { google: "Google", github: "GitHub" } as const;
const LOOK_NAMES: Record<LookId, string> = {
    cap: "Cap",
    headphones: "Headphones",
    glasses: "Glasses",
    crown: "Crown",
};
const BEST_CHUNKS = 5;

export default function Profile(): JSX.Element {
    const app = useAppState();
    const badgeUp = createBadgeUp(app);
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
        { key: "mastered", label: "Chunks mastered", value: app.completedChunks().size },
        { key: "frontier", label: "Learning chunk", value: app.frontier() ?? "Complete" },
    ]);

    const goal = createMemo(() => {
        const target = app.profile().goal;

        return target === null
            ? null
            : { target, ...goalProgress(app.allTimeBest(), target, app.completedChunks()) };
    });

    const best = createMemo(() => bestChunks(app.points(), BEST_CHUNKS));

    const offer = createMemo(() =>
        freezeOffer({
            held: app.streak().freezes,
            balance: app.decimals(),
            today: app.today(),
            purchases: app.profile().purchases,
        }),
    );

    const freezeNote = (): string | null => {
        switch (offer().reason) {
            case "cap":
                return "You hold the most freezes there are, 7";
            case "today":
                return "One a day, more tomorrow";
            case "funds":
                return `${offer().price - app.decimals()} more decimals to go`;
            default:
                return null;
        }
    };

    const buyAFreeze = (): void => {
        const patch = buyFreeze(app.profile(), {
            held: app.streak().freezes,
            balance: app.decimals(),
            today: app.today(),
        });

        if (patch !== null) {
            app.updateProfile(patch);
        }
    };

    const lookAction = (id: LookId, price: number): JSX.Element => {
        const name = LOOK_NAMES[id];

        if (!ownsLook(app.profile(), id)) {
            return (
                <button
                    type="button"
                    disabled={!app.loaded() || app.decimals() < price}
                    aria-label={`Buy ${name} for ${price} decimals`}
                    onClick={() => {
                        const patch = buyLook(app.profile(), id, {
                            balance: app.decimals(),
                            today: app.today(),
                        });

                        if (patch !== null) {
                            app.updateProfile(patch);
                        }
                    }}
                >
                    <Icon name="coins" size={18} />
                    {price}
                </button>
            );
        }

        return app.profile().look === id ? (
            <button type="button" onClick={() => app.updateProfile({ look: null })}>
                Take off {name}
            </button>
        ) : (
            <button type="button" onClick={() => app.updateProfile({ look: id })}>
                Wear {name}
            </button>
        );
    };

    const [editing, setEditing] = createSignal(false);
    const [goalMessage, setGoalMessage] = createSignal<string | null>(null);
    const [signOutError, setSignOutError] = createSignal<string | null>(null);
    let goalInput: HTMLInputElement | undefined;
    let goalSection: HTMLDivElement | undefined;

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

            if (isNative()) {
                await signOutNative();
            }
            navigate("/signin");
        } catch (cause) {
            setSignOutError(cause instanceof Error ? cause.message : "Sign-out failed");
        }
    };

    const goalSummary = (): string => {
        const g = goal();

        if (g === null) {
            return "No goal yet";
        }

        return g.remaining > 0 ? `${g.remaining} digits to go` : "Goal reached";
    };

    const chunksSummary = (): string => {
        const top = best()[0];

        return top === undefined
            ? ""
            : `Chunk ${top.chunk} · ${MASTERY_TIERS[top.tier]?.name ?? "No tier yet"}`;
    };

    const balance = (): JSX.Element => (
        <span class={styles.balance} data-stat="decimals">
            <Icon name="coins" size={18} />
            {app.decimals()} decimals
        </span>
    );

    const prompt = (label: string): JSX.Element => (
        <button type="button" class={styles.prompt} onClick={() => setEditing(true)}>
            {label}
        </button>
    );

    return (
        <div class={styles.profile}>
            <header class={styles.header}>
                <Character size={96} look={app.profile().look} />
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

            <section class={styles.level} aria-label="Level">
                <Badge level={app.level().level} size={72} celebrate={badgeUp()?.change} />
                <div class={styles.levelText}>
                    <p class={styles.levelName}>Level {app.level().level}</p>
                    <span class={styles.track} aria-hidden="true">
                        <span
                            class={styles.fill}
                            style={{ width: `${(100 * app.level().into) / app.level().needed}%` }}
                        />
                    </span>
                    <p class={styles.xp}>
                        {app.level().needed - app.level().into} XP to level {app.level().level + 1}
                    </p>
                </div>
            </section>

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

            <Fold id="goal" title="Goal" summary={goalSummary()}>
                <div class={styles.goal} ref={goalSection}>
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
                </div>
            </Fold>

            <MasteryCollection />
            <Show when={best().length > 0}>
                <Fold id="chunks" title="Best chunks" summary={chunksSummary()} class={styles.chunks}>
                    <ol>
                        <For each={best()}>
                            {(row) => (
                                <li data-best-chunk={row.chunk}>
                                    <a href={`/chunks/${row.chunk}`}>Chunk {row.chunk}</a>
                                    <span class={styles.tier} data-tier={row.tier}>
                                        {MASTERY_TIERS[row.tier]?.name ?? "No tier yet"}
                                    </span>
                                    <span class={styles.points}>{row.points} points</span>
                                </li>
                            )}
                        </For>
                    </ol>
                </Fold>
            </Show>

            <Fold id="shop" title="Shop" summary={balance()} class={styles.shop}>
                {balance()}
                <ul>
                    <li>
                        <Icon name="snowflake" size={22} />
                        <div class={styles.item}>
                            <span>Streak freeze</span>
                            <Show when={freezeNote()}>
                                {(note) => <span class={styles.note}>{note()}</span>}
                            </Show>
                        </div>
                        <button
                            type="button"
                            disabled={!app.loaded() || !offer().ok}
                            aria-label={`Buy a streak freeze for ${offer().price} decimals`}
                            onClick={buyAFreeze}
                        >
                            <Icon name="coins" size={18} />
                            {offer().price}
                        </button>
                    </li>
                    <For each={LOOKS}>
                        {(look) => (
                            <li data-look-item={look.id}>
                                <Character size={36} look={look.id} />
                                <div class={styles.item}>
                                    <span>{LOOK_NAMES[look.id]}</span>
                                    <Show
                                        when={
                                            !ownsLook(app.profile(), look.id) && app.decimals() < look.price
                                        }
                                    >
                                        <span class={styles.note}>
                                            {look.price - app.decimals()} more decimals to go
                                        </span>
                                    </Show>
                                </div>
                                {lookAction(look.id, look.price)}
                            </li>
                        )}
                    </For>
                </ul>
            </Fold>

            <Modal
                title="Goal"
                open={editing()}
                onClose={() => setEditing(false)}
                fallbackFocus={() => goalSection?.querySelector("button")}
            >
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
                    <Show when={goalMessage()}>{(text) => <p class={styles.message}>{text()}</p>}</Show>
                </form>
            </Modal>

            <Show when={isNative()}>
                <Fold id="widgets" title="Widgets" summary={`${WIDGET_COUNT} for your home screen`}>
                    <WidgetsSection />
                </Fold>
            </Show>

            <Show when={!guest()}>
                <section class={styles.account} data-flip>
                    <button type="button" disabled={app.handles === null} onClick={signOut}>
                        Sign out
                    </button>
                    <Show when={signOutError()}>{(text) => <p class={styles.message}>{text()}</p>}</Show>
                </section>
            </Show>
        </div>
    );
}
