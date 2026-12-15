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

import { chestNames, WingedChest } from "../components/MasteryMedal/MasteryMedal";
import Page from "../components/Page/Page";
import { questLabel } from "../components/Quests/Quests";
import { createProfileFeedback, type Feedback } from "../lib/feedback";
import { useAppState } from "../state/AppState";
import styles from "./Chest.module.scss";

interface ChestProps {
    feedback?: Feedback;
}

export default function Chest(p: ChestProps): JSX.Element {
    const app = useAppState();
    const params = useParams();
    const navigate = useNavigate();
    const feedback = p.feedback ?? createProfileFeedback(app.profile);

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
        feedback.chest?.(next, tier(), tier() > before);

        if (next === CHEST_TAPS) {
            const patch = claimChest(app.profile(), day(), slot);

            if (patch !== null) {
                app.updateProfile(patch);
            }

            if (!feedback.chest) feedback.fanfare();
            // The chest button is disabled now; hand focus on so the keyboard isn't stranded.
            continueButton?.focus();
        } else if (feedback.chest) {
            return;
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
                        data-variant="art"
                        disabled={opened()}
                        aria-label={opened() ? "Opened" : `Tap to open, ${CHEST_TAPS - taps()} left`}
                        onClick={tap}
                    >
                        <WingedChest tier={tier()} taps={taps()} size={180} />
                    </button>
                    <div class={styles.status} data-chest-status aria-live="polite">
                        <p class={styles.tier}>{chestNames[tier()]} chest</p>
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
