import { type Achievement, claimable, nextStep, stepShare, type Target } from "@spidrun/core";
import { createSignal, For, Show } from "solid-js";

import { count } from "../../lib/format";
import { chestName, ITEM_NAMES } from "../../lib/rewardWords";
import { TRACK_LOOK, trackTarget, trackValue } from "../../lib/trackLook";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon, NextIcon, TickIcon } from "../../ui/icons";
import { Unfold } from "../../ui/Unfold";
import { WearArt } from "../wardrobe/WearArt";
import styles from "./Achievements.module.scss";

function Pay(props: { step: Target }) {
    return (
        <span class={styles.pay}>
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
            <Show when={props.step.coins}>
                {(coins) => (
                    <span class={styles.coins}>
                        <CoinIcon />
                        {count(coins())}
                    </span>
                )}
            </Show>
        </span>
    );
}

/** One achievement. Its head is always as tall, also with something to claim, and opens to every step. */
export function AchievementRow(props: { achievement: Achievement; onClaim: () => void }) {
    const [open, setOpen] = createSignal(false);
    const id = () => props.achievement.id;
    const look = () => TRACK_LOOK[id()];
    const due = () => claimable(props.achievement);
    /** The one to claim, or else the one to reach. Null when all is done. */
    const step = () => due()[0] ?? nextStep(props.achievement);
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
                <span class={styles.count}>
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
                        <span class={styles.bar} aria-hidden="true">
                            <i
                                data-any={stepShare(props.achievement) > 0 || undefined}
                                style={{ width: `${100 * stepShare(props.achievement)}%` }}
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
                <span class={styles.next}>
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
                        <ul>
                            <For each={props.achievement.steps}>
                                {(one) => (
                                    <li data-reached={one.reached || undefined}>
                                        <span>{trackValue(id(), one.at)}</span>
                                        <Pay step={one} />
                                        <em>
                                            <Show when={one.claimed}>
                                                <span class={styles.tick} role="img" aria-label="Claimed">
                                                    <TickIcon />
                                                </span>
                                            </Show>
                                        </em>
                                    </li>
                                )}
                            </For>
                        </ul>
                    </div>
                )}
            </Unfold>
        </li>
    );
}
