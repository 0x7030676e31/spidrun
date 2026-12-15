import { badgeChange, type LevelGain, type LevelProgress, xpForLevel } from "@spidrun/core";
import { createEffect, createSignal, type JSX, on, onCleanup, Show } from "solid-js";

import type { Feedback } from "../../lib/feedback";
import Badge from "../Badge/Badge";
import { MedalAward } from "../MasteryMedal/Rewards";
import { motionAllowed, useSkipped, useStage } from "../Reveal/Reveal";
import styles from "./XpGain.module.scss";

/** Matches the bar's transition. */
const FILL_MS = 500;
const LEVEL_UP_MS = 300;
/** A run that made more level-ups shows only this many, then lands on its level. */
const MAX_LEVEL_UPS = 3;

interface Shown extends LevelProgress {
    levelUp: boolean;
    rankUp: boolean;
    /** The bar jumps to its value without filling, as it empties after a level-up. */
    snap: boolean;
}

interface XpGainProps {
    gain: LevelGain;
    /** Plays once this turns true; the level as it was before the run shows until then. */
    start: boolean;
    feedback?: Feedback;
}

/** The XP a run earned, filling the level bar level by level. Never holds up the screen around it. */
export default function XpGain(p: XpGainProps): JSX.Element {
    const animate = motionAllowed();
    const revealSkipped = useSkipped();
    const [fastForward, skip] = createSignal(false);
    const skipped = () => revealSkipped() || fastForward();
    createEffect(() => {
        if (!p.start || !animate || skipped() || !p.gain.mastery?.length) return;
        const finish = (event: MouseEvent) => {
            if (event.target instanceof Element && !event.target.closest("button,a,input")) skip(true);
        };
        document.addEventListener("click", finish);
        onCleanup(() => document.removeEventListener("click", finish));
    });
    const [ready, setReady] = createSignal(!animate);
    const settled = (): Shown => ({
        ...p.gain.after,
        levelUp: p.gain.after.level > p.gain.before.level,
        rankUp: p.gain.rankUp,
        snap: false,
    });
    const [shown, setShown] = createSignal<Shown>(
        animate ? { ...p.gain.before, levelUp: false, rankUp: false, snap: true } : settled(),
    );
    const timers: number[] = [];
    let played = false;

    const play = (): void => {
        const { before, after, rankUp } = p.gain;
        const levelUps = Math.min(after.level - before.level, MAX_LEVEL_UPS);
        let t = 0;

        for (let i = 1; i <= levelUps; i++) {
            const last = i === levelUps;
            const level = last ? after.level : before.level + i;

            timers.push(window.setTimeout(() => setShown((s) => ({ ...s, into: s.needed, snap: false })), t));
            t += FILL_MS;
            timers.push(
                window.setTimeout(() => {
                    setShown({
                        level,
                        into: 0,
                        needed: xpForLevel(level),
                        levelUp: true,
                        rankUp: last && rankUp,
                        snap: true,
                    });

                    if (last && rankUp) {
                        p.feedback?.fanfare();
                    } else {
                        p.feedback?.stamp();
                    }
                }, t),
            );
            t += LEVEL_UP_MS;
        }

        timers.push(window.setTimeout(() => setShown(settled()), t));
        if (p.gain.mastery?.length)
            timers.push(
                window.setTimeout(() => {
                    setReady(true);
                    p.feedback?.stamp();
                }, t + FILL_MS),
            );
    };

    createEffect(
        on(
            () => p.start && !skipped(),
            (start) => {
                if (start && animate && !played) {
                    played = true;
                    play();
                }
            },
        ),
    );

    createEffect(() => {
        if (skipped()) {
            for (const timer of timers) window.clearTimeout(timer);
            setShown(settled());
            setReady(true);
        }
    });
    onCleanup(() => {
        for (const timer of timers) {
            window.clearTimeout(timer);
        }
    });

    return (
        <div class={styles.xp} data-result="xp" data-animate={animate ? "" : undefined}>
            <div class={styles.head}>
                <Show when={shown().level} keyed>
                    {(level) => (
                        <span class={styles.badge} data-rank={shown().rankUp ? "" : undefined}>
                            <Badge
                                level={level}
                                size={40}
                                celebrate={
                                    animate && shown().rankUp ? badgeChange(p.gain.before.level, level) : null
                                }
                            />
                        </span>
                    )}
                </Show>
                <Show when={shown().level} keyed>
                    {(level) => (
                        <span class={styles.level} data-testid="level">
                            Level {level}
                        </span>
                    )}
                </Show>
                <span class={styles.gain} data-result="xp-gained">
                    +{p.gain.xp} XP
                </span>
            </div>
            <div
                class={styles.track}
                role="progressbar"
                aria-label="Level progress"
                aria-valuemin={0}
                aria-valuemax={shown().needed}
                aria-valuenow={shown().into}
                data-snap={shown().snap ? "" : undefined}
                style={{ "--fill": String(shown().into / shown().needed) }}
            />
            <div class={styles.news} aria-live="polite">
                <Show when={shown().levelUp}>
                    <Show when={shown().level} keyed>
                        <span class={styles.levelUp} data-rank={shown().rankUp ? "" : undefined}>
                            {shown().rankUp ? "Rank up!" : "Level up!"}
                        </span>
                    </Show>
                    <Show when={p.gain.decimals > 0}>
                        <span class={styles.decimals}>+{p.gain.decimals} decimals</span>
                    </Show>
                </Show>
            </div>
            <Show when={!!p.gain.mastery?.length && p.gain.mastery}>
                {(gains) => (
                    <div
                        data-medal-reveal
                        inert={!ready() || !p.start}
                        style={{ visibility: ready() && p.start ? "visible" : "hidden" }}
                    >
                        <MedalAward
                            gains={gains()}
                            feedback={p.feedback}
                            animate={ready() && p.start && animate && !skipped()}
                        />
                    </div>
                )}
            </Show>
        </div>
    );
}

/** XpGain inside a reveal, playing from stage `at`. */
export function StagedXpGain(p: { gain: LevelGain; at: number; feedback?: Feedback }): JSX.Element {
    const stage = useStage();

    return <XpGain gain={p.gain} start={stage() >= p.at} feedback={p.feedback} />;
}
