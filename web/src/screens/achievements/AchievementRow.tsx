import {
    type Achievement,
    type AchievementStep,
    claimable,
    nextStep,
    stepShare,
    type Target,
} from "@spidrun/core";
import { createSignal, For, Show } from "solid-js";

import { count as written } from "../../lib/format";
import { comeIn } from "../../lib/motion";
import { chestName, ITEM_NAMES } from "../../lib/rewardWords";
import { TRACK_LOOK, trackTarget, trackValue } from "../../lib/trackLook";
import { whenChanged } from "../../lib/whenChanged";
import { Bar } from "../../ui/Bar";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon, NextIcon, TickIcon } from "../../ui/icons";
import { Unfold } from "../../ui/Unfold";
import { WearArt } from "../wardrobe/WearArt";
import styles from "./Achievements.module.scss";

function Pay(props: { step: Target }) {
    return (
        <span class={styles.pay}>
            <Show when={props.step.coins}>
                {(coins) => (
                    <span class={styles.coins}>
                        <CoinIcon />
                        {written(coins())}
                    </span>
                )}
            </Show>
            <Show when={props.step.chest}>
                {(tier) => (
                    <span role="img" aria-label={chestName(tier())}>
                        <ChestArt tier={tier()} />
                    </span>
                )}
            </Show>
            <Show when={props.step.item}>
                {(item) => (
                    <span role="img" aria-label={ITEM_NAMES[item()]}>
                        <WearArt item={item()} />
                    </span>
                )}
            </Show>
        </span>
    );
}

/** One achievement. Its head is always as tall, also with something to claim, and opens to every step. */
export function AchievementRow(props: {
    achievement: Achievement;
    /** Until its bar fills, in ms. */
    delay: number;
    onClaim: () => void;
}) {
    const [open, setOpen] = createSignal(false);
    const id = () => props.achievement.id;
    const look = () => TRACK_LOOK[id()];
    const due = () => claimable(props.achievement);
    /** The one to claim, or else the one to reach. Null when all is done. */
    const step = () => due()[0] ?? nextStep(props.achievement);
    let next!: HTMLSpanElement;
    let count!: HTMLSpanElement;

    // Claimed: the next target takes the place of the one that was reached.
    whenChanged(
        () => step()?.at,
        () => {
            comeIn(next, 120, "translateY(10px)", 320);
            comeIn(count, 0, "translateY(10px)", 320);
        },
    );

    /** How much of the way to a step is behind the player, from 0 to 1. */
    const wayTo = (one: AchievementStep) =>
        one.reached ? 1 : one === nextStep(props.achievement) ? stepShare(props.achievement) : 0;
    const longest = () => Math.max(...props.achievement.steps.map(({ at }) => trackTarget(id(), at).length));

    const now = () => {
        const { now } = props.achievement;

        return now === null ? "–" : trackValue(id(), now);
    };

    return (
        <li class={styles.track} style={{ "--track-color": look().color }}>
            <div class={styles.head} data-due={due().length > 0 || undefined}>
                <button
                    type="button"
                    class={styles.open}
                    aria-expanded={open()}
                    aria-label={`${look().name}, every step`}
                    onClick={() => setOpen(!open())}
                />
                <span class={styles.icon} aria-hidden="true">
                    {look().icon()}
                </span>
                <b class={styles.name}>{look().name}</b>
                <span ref={count} class={styles.count}>
                    <Show when={step()} fallback={<b>{now()}</b>}>
                        {(target) => (
                            <Show
                                when={due().length > 0}
                                fallback={
                                    <>
                                        <b>{now()}</b> / {trackTarget(id(), target().at)}
                                    </>
                                }
                            >
                                <b>{trackTarget(id(), target().at)}</b> reached
                            </Show>
                        )}
                    </Show>
                </span>
                <Show
                    when={due().length > 0}
                    fallback={
                        <span class={styles.bar}>
                            <Bar
                                share={stepShare(props.achievement)}
                                color="var(--track-color)"
                                delay={props.delay}
                            />
                        </span>
                    }
                >
                    <button
                        type="button"
                        class={styles.claim}
                        aria-label={`Claim ${look().name}`}
                        onClick={() => props.onClaim()}
                    >
                        Claim{due().length > 1 ? ` ${due().length}` : ""}
                    </button>
                </Show>
                <span ref={next} class={styles.next}>
                    <Show when={step()} fallback="All done">
                        {(target) => <Pay step={target()} />}
                    </Show>
                </span>
                <span class={styles.more} data-open={open() || undefined} aria-hidden="true">
                    <NextIcon />
                </span>
            </div>
            <Unfold when={open() || null}>
                {() => (
                    <div class={styles.steps}>
                        <p>{look().about}</p>
                        <ol style={{ "--longest": `${longest()}ch` }}>
                            <For each={props.achievement.steps}>
                                {(one, i) => (
                                    <li
                                        data-state={
                                            one.claimed
                                                ? "claimed"
                                                : one.reached
                                                  ? "reached"
                                                  : one === nextStep(props.achievement)
                                                    ? "next"
                                                    : undefined
                                        }
                                        style={{ "--way": wayTo(one), "--nth": i() }}
                                    >
                                        <i class={styles.node}>
                                            <Show when={one.reached}>
                                                <span
                                                    role="img"
                                                    aria-label={one.claimed ? "Claimed" : "Reached"}
                                                >
                                                    <TickIcon />
                                                </span>
                                            </Show>
                                        </i>
                                        <b>{trackTarget(id(), one.at)}</b>
                                        <Pay step={one} />
                                    </li>
                                )}
                            </For>
                        </ol>
                    </div>
                )}
            </Unfold>
        </li>
    );
}
