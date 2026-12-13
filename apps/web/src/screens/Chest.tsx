import { useNavigate, useParams } from "@solidjs/router";
import {
    CHEST_TAPS,
    type ChestTier,
    chestClaimed,
    chestDecimals,
    chestTaps,
    claimChest,
    type DayKey,
    dailyQuests,
    type Quest,
    questProgress,
    summarizeDay,
} from "@spidrun/core";
import { createSignal, type JSX, Show } from "solid-js";

import Page from "../components/Page/Page";
import { questLabel } from "../components/Quests/Quests";
import { createWebFeedback, type Feedback } from "../lib/feedback";
import { useAppState } from "../state/AppState";
import styles from "./Chest.module.scss";

interface ChestProps {
    feedback?: Feedback;
}

const TIER_NAMES = ["Plain", "Silver", "Gold", "Prism"] as const;

interface ChestColours {
    body: string;
    edge: string;
    band: string;
}

/** Lid, body and band colours per tier. */
const TIER_COLOURS: readonly [ChestColours, ChestColours, ChestColours, ChestColours] = [
    { body: "#b07a45", edge: "#7a5230", band: "#8a8f94" },
    { body: "#aab7bf", edge: "#6f7f88", band: "#eef3f6" },
    { body: "#ffc21a", edge: "#c99300", band: "#fff1bd" },
    { body: "#a77bff", edge: "#6a46c4", band: "#7fe8ff" },
];

export default function Chest(p: ChestProps): JSX.Element {
    const app = useAppState();
    const params = useParams();
    const navigate = useNavigate();
    const feedback =
        p.feedback ??
        createWebFeedback({ sound: () => app.profile().sound, haptics: () => app.profile().haptics });

    const slot = Number(params.slot);
    const [taps, setTaps] = createSignal(0);
    // Today until the first tap, then fixed: an untapped chest closes at midnight, a tapped one pays for its day.
    const [openedOn, setOpenedOn] = createSignal<DayKey | null>(null);
    const day = (): DayKey => openedOn() ?? app.today();
    const quest = (): Quest | undefined => dailyQuests(day())[slot];
    const tiers = (): ChestTier[] => (Number.isInteger(slot) ? chestTaps(day(), slot) : []);
    let continueButton: HTMLButtonElement | undefined;

    const ready = (): boolean => {
        // Claims are read from the profile, so wait for it before offering a chest.
        const current = quest();

        if (current === undefined || !app.loaded()) {
            return false;
        }

        const dayRuns = app.runs().filter((run) => run.localDay === day());

        return (
            questProgress(current, dayRuns, summarizeDay(day(), dayRuns)).done &&
            !chestClaimed(app.profile(), day(), slot)
        );
    };

    // Once tapped the chest stays on screen, even after the claim makes it no longer ready.
    const open = (): boolean => taps() > 0 || ready();
    const tier = (): ChestTier => (taps() === 0 ? 0 : (tiers()[taps() - 1] ?? 0));
    const opened = (): boolean => taps() >= CHEST_TAPS;
    const colours = (): ChestColours => TIER_COLOURS[tier()];

    const tap = (): void => {
        if (opened()) {
            return;
        }

        if (taps() === 0) {
            setOpenedOn(day());
        }

        const before = tier();
        const next = taps() + 1;
        setTaps(next);

        if (next === CHEST_TAPS) {
            const patch = claimChest(app.profile(), day(), slot);

            if (patch !== null) {
                app.updateProfile(patch);
            }

            feedback.fanfare();
            // The chest button is disabled now; hand focus on so the keyboard isn't stranded.
            continueButton?.focus();
        } else if (tier() > before) {
            feedback.stamp();
        } else {
            feedback.tick(next);
        }
    };

    return (
        <Page title="Chest">
            <Show
                when={open()}
                fallback={
                    <div class={styles.empty}>
                        <p>Nothing to open yet</p>
                        <p class={styles.hint}>Finish a quest on Today to earn its chest</p>
                    </div>
                }
            >
                <div class={styles.stage} data-tier={tier()}>
                    <Show when={quest()}>{(q) => <p class={styles.quest}>{questLabel(q())}</p>}</Show>
                    <button
                        type="button"
                        class={styles.chest}
                        disabled={opened()}
                        aria-label={opened() ? "Opened" : `Tap to open, ${CHEST_TAPS - taps()} left`}
                        onClick={tap}
                    >
                        <Show when={taps() + 1} keyed>
                            <svg
                                viewBox="0 0 120 100"
                                width="180"
                                height="150"
                                aria-hidden="true"
                                class={styles.art}
                            >
                                <Show when={opened()}>
                                    <path
                                        d="M12 40 22 6h76l10 34z"
                                        fill={colours().edge}
                                        stroke={colours().edge}
                                        stroke-width="3"
                                        stroke-linejoin="round"
                                    />
                                    <circle cx="44" cy="40" r="9" fill="var(--gold)" />
                                    <circle cx="76" cy="40" r="9" fill="var(--gold)" />
                                    <circle cx="60" cy="34" r="12" fill="var(--gold)" />
                                </Show>
                                <rect x="10" y="44" width="100" height="50" rx="8" fill={colours().edge} />
                                <rect x="10" y="40" width="100" height="48" rx="8" fill={colours().body} />
                                <Show when={!opened()}>
                                    <path
                                        d="M10 40a50 26 0 0 1 100 0z"
                                        fill={colours().body}
                                        stroke={colours().edge}
                                        stroke-width="3"
                                    />
                                </Show>
                                <rect
                                    x="52"
                                    y={opened() ? 40 : 14}
                                    width="16"
                                    height={opened() ? 48 : 74}
                                    fill={colours().band}
                                />
                                <rect x="54" y="46" width="12" height="14" rx="3" fill={colours().edge} />
                            </svg>
                        </Show>
                    </button>
                    <div class={styles.status} data-chest-status aria-live="polite">
                        <p class={styles.tier}>{TIER_NAMES[tier()]} chest</p>
                        <Show when={opened()}>
                            <p class={styles.reward}>
                                <span data-result="decimals">+{chestDecimals(day(), slot)}</span> decimals
                            </p>
                        </Show>
                    </div>
                    <Show
                        when={opened()}
                        fallback={
                            <p class={styles.hint}>
                                Tap {CHEST_TAPS - taps()}{" "}
                                {CHEST_TAPS - taps() === 1 ? "more time" : "more times"}, each tap can raise
                                it a tier
                            </p>
                        }
                    >
                        <button
                            ref={continueButton}
                            type="button"
                            data-variant="primary"
                            onClick={() => navigate("/")}
                        >
                            Continue
                        </button>
                    </Show>
                </div>
            </Show>
        </Page>
    );
}
