import {
    CHEST_TAPS,
    chestsForGain,
    MASTERY_TIERS,
    type MasteryChest,
    type MasteryGain,
    masteryCounts,
    masteryTier,
    pendingMasteryChests,
} from "@spidrun/core";
import { createMemo, createSignal, For, type JSX, Show } from "solid-js";

import { createProfileFeedback, type Feedback } from "../../lib/feedback";
import { useAppState } from "../../state/AppState";
import { chestNames, MasteryMedal, WingedChest } from "./MasteryMedal";
import styles from "./Rewards.module.scss";

function ChestQueue(p: { gains?: MasteryGain[]; feedback?: Feedback }): JSX.Element {
    const app = useAppState();
    const feedback = p.feedback ?? createProfileFeedback(app.profile);
    const pending = createMemo(() => {
        if (!app.loaded()) return [];
        const claims = app.profile().masteryClaims;
        const available = pendingMasteryChests(app.points(), claims);
        if (!p.gains) return available;
        const earned = new Set(p.gains.flatMap(chestsForGain).map((c) => c.key));
        return available.filter((c) => earned.has(c.key));
    });
    const [opened, setOpened] = createSignal<{ chest: MasteryChest; total: number }>();
    const [progress, setProgress] = createSignal({ key: "", count: 0 });
    const current = () => opened()?.chest ?? pending()[0];
    const taps = () => (opened() ? CHEST_TAPS : progress().key === current()?.key ? progress().count : 0);
    const tier = () => current()?.taps[taps() - 1] ?? current()?.minimum ?? 0;
    function collect(all: boolean) {
        const chest = current();
        if (!chest || opened()) return;
        const awards = all ? pending() : [chest];
        const total = awards.reduce((sum, c) => sum + c.decimals, 0);
        setOpened({ chest, total });
        app.updateProfile({ masteryClaims: awards.map(({ key, decimals }) => ({ key, decimals })) });
        feedback.chest?.(CHEST_TAPS, tier(), false);
    }
    function tap() {
        const chest = current();
        if (!chest || opened()) return;
        const before = tier();
        const count = taps() + 1;
        if (count === CHEST_TAPS) {
            collect(false);
            return;
        }
        setProgress({ key: chest.key, count });
        feedback.chest?.(count, tier(), tier() > before);
    }
    return (
        <Show when={current()}>
            {(chest) => (
                <div class={styles.queue}>
                    <button
                        type="button"
                        data-variant="art"
                        aria-label={
                            opened()
                                ? "Opened"
                                : `Open ${chestNames[tier()]} chest, ${CHEST_TAPS - taps()} taps left`
                        }
                        disabled={!!opened()}
                        onClick={tap}
                    >
                        <WingedChest tier={tier()} taps={taps()} size={104} />
                    </button>
                    <div aria-live="polite">
                        <strong>{chestNames[tier()]} chest</strong>
                        <Show
                            when={opened()}
                            fallback={
                                <p>
                                    Chunk {chest().chunk} · {CHEST_TAPS - taps()}{" "}
                                    {taps() === 2 ? "tap" : "taps"} left
                                </p>
                            }
                        >
                            {(award) => <p>+{award().total} decimals</p>}
                        </Show>
                        <Show when={opened() && pending().length > 0}>
                            <button class={styles.link} type="button" onClick={() => setOpened(undefined)}>
                                Next chest
                            </button>
                        </Show>
                        <Show when={!opened() && pending().length > 1}>
                            <button type="button" class={styles.link} onClick={() => collect(true)}>
                                Collect all ({pending().length})
                            </button>
                        </Show>
                    </div>
                </div>
            )}
        </Show>
    );
}

export function MasteryCollection(): JSX.Element {
    const app = useAppState();
    const counts = createMemo(() => masteryCounts(app.points()));
    const [all, setAll] = createSignal(false);
    const [selected, select] = createSignal<number>();
    const earned = () =>
        counts()
            .map((_, i) => i)
            .reverse()
            .filter((i) => counts()[i]);
    const indices = () => (all() ? MASTERY_TIERS.map((_, i) => i) : earned().slice(0, 3));
    return (
        <Show when={app.loaded() && earned().length}>
            <section class={styles.collection} aria-label="Chunk medals">
                <div class={styles.head}>
                    <h2>Chunk medals</h2>
                    <button
                        class={styles.link}
                        type="button"
                        aria-expanded={all()}
                        onClick={() => {
                            setAll(!all());
                            select(undefined);
                        }}
                    >
                        {all() ? "Show fewer" : "See all medals"}
                    </button>
                </div>
                <div class={styles.grid}>
                    <For each={indices()}>
                        {(i) => (
                            <button
                                type="button"
                                data-variant="art"
                                data-medal-count={counts()[i]}
                                aria-label={`${MASTERY_TIERS[i]?.name}, ${counts()[i]} ${counts()[i] === 1 ? "chunk" : "chunks"}`}
                                aria-pressed={selected() === i}
                                onClick={() => select(selected() === i ? undefined : i)}
                            >
                                <MasteryMedal tier={i} size={52} />
                                <span>{MASTERY_TIERS[i]?.name}</span>
                                <strong>{counts()[i]}</strong>
                            </button>
                        )}
                    </For>
                </div>
                <Show when={selected() !== undefined}>
                    <div class={styles.detail}>
                        <strong>
                            {MASTERY_TIERS[selected() ?? 0]?.points.toLocaleString("en-US")} points
                        </strong>
                        <For
                            each={[...app.points()]
                                .filter(([, v]) => masteryTier(v) === selected())
                                .sort(([a], [b]) => a - b)}
                        >
                            {([chunk]) => <a href={`/chunks/${chunk}`}>Chunk {chunk}</a>}
                        </For>
                    </div>
                </Show>
                <ChestQueue />
            </section>
        </Show>
    );
}
export function MedalAward(p: { gains: MasteryGain[]; feedback?: Feedback; animate: boolean }): JSX.Element {
    const app = useAppState();
    const owner = app.user()?.uid;
    const [expanded, setExpanded] = createSignal(false);
    return (
        <Show when={app.user()?.uid === owner}>
            <div class={styles.award} data-animate={p.animate ? "" : undefined} aria-live="polite">
                <For each={expanded() ? p.gains : p.gains.slice(0, 1)}>
                    {(gain) => (
                        <div class={styles.row}>
                            <MasteryMedal tier={masteryTier(gain.tier.points)} size={58} />
                            <div>
                                <strong>
                                    Chunk {gain.chunk} · {gain.tier.name}
                                </strong>
                                <div class={styles.track}>
                                    <div style={{ "--start": String(gain.before / gain.tier.points) }} />
                                </div>
                                <small>{gain.tier.points.toLocaleString("en-US")} mastery points</small>
                            </div>
                        </div>
                    )}
                </For>
                <div class={styles.head}>
                    <strong>+{p.gains.reduce((sum, g) => sum + g.tier.decimals, 0)} decimals</strong>
                    <Show when={p.gains.length > 1}>
                        <button
                            type="button"
                            class={styles.link}
                            aria-expanded={expanded()}
                            onClick={() => setExpanded(!expanded())}
                        >
                            {expanded() ? "Show fewer" : `All ${p.gains.length} medals`}
                        </button>
                    </Show>
                </div>
                <ChestQueue gains={p.gains} feedback={p.feedback} />
            </div>
        </Show>
    );
}
