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
import { Bar, barDelay } from "../../ui/Bar";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon, NextIcon, TickIcon } from "../../ui/icons";
import { Unfold } from "../../ui/Unfold";
import { WearArt } from "../wardrobe/WearArt";
import styles from "./Achievements.module.scss";

/** What reaching some steps pays, all of it together. */
function Pay(props: { steps: readonly Target[] }) {
    const coins = () => props.steps.reduce((sum, { coins = 0 }) => sum + coins, 0);

    return (
        <span class={styles.pay}>
            <For each={props.steps.flatMap(({ chest }) => chest ?? [])}>
                {(tier) => (
                    <span role="img" aria-label={chestName(tier)}>
                        <ChestArt tier={tier} />
                    </span>
                )}
            </For>
            <For each={props.steps.flatMap(({ item }) => item ?? [])}>
                {(item) => (
                    <span role="img" aria-label={ITEM_NAMES[item]}>
                        <WearArt item={item} />
                    </span>
                )}
            </For>
            <Show when={coins()}>
                <span class={styles.coins}>
                    <CoinIcon />
                    {written(coins())}
                </span>
            </Show>
        </span>
    );
}

/** One achievement. Its head is always as tall, also with something to claim, and opens to every step. */
export function AchievementRow(props: {
    achievement: Achievement;
    /** Where it is in the list. */
    index: number;
    onClaim: () => void;
}) {
    const [open, setOpen] = createSignal(false);
    const id = () => props.achievement.id;
    const look = () => TRACK_LOOK[id()];
    const due = () => claimable(props.achievement);
    /** The one to reach. Null when all is done. */
    const ahead = () => nextStep(props.achievement);
    let next!: HTMLSpanElement;
    let count!: HTMLSpanElement;

    // Claimed: the next target takes the place of what was ready.
    whenChanged(
        () => due().length > 0,
        (isDue) => {
            if (!isDue) {
                comeIn(count, 0, "translateY(10px)", 320);
                comeIn(next, 120, "translateY(10px)", 320);
            }
        },
    );

    const stateOf = (one: AchievementStep) =>
        one.claimed ? "claimed" : one.reached ? "reached" : one === ahead() ? "next" : undefined;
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
                <b class={styles.name}>
                    {look().name.replace(/\S+$/, "")}
                    {/* The arrow never goes onto a line of its own. */}
                    <span class={styles.last}>
                        {look().name.split(" ").at(-1)}
                        <span class={styles.more} data-open={open() || undefined} aria-hidden="true">
                            <NextIcon />
                        </span>
                    </span>
                </b>
                <Bar
                    share={due().length > 0 ? 1 : stepShare(props.achievement)}
                    color="var(--track-color)"
                    of={(due().at(-1) ?? ahead() ?? props.achievement.steps.at(-1))?.at}
                    delay={barDelay(props.index)}
                    class={styles.bar}
                />
                <Show
                    when={due().length > 0}
                    fallback={
                        <>
                            <span ref={count} class={styles.count}>
                                <b>{now()}</b>
                                <Show when={ahead()}>{(one) => <> / {trackTarget(id(), one().at)}</>}</Show>
                            </span>
                            <span ref={next} class={styles.next}>
                                <Show when={ahead()} fallback="All done">
                                    {(one) => <Pay steps={[one()]} />}
                                </Show>
                            </span>
                        </>
                    }
                >
                    <span class={styles.due}>
                        <Pay steps={due()} />
                    </span>
                    <button
                        type="button"
                        class={styles.claim}
                        aria-label={`Claim ${look().name}`}
                        onClick={() => props.onClaim()}
                    >
                        Claim{due().length > 1 ? ` ${due().length}` : ""}
                    </button>
                </Show>
            </div>
            <Unfold when={open() || null}>
                {() => (
                    <div class={styles.steps}>
                        <p>{look().about}</p>
                        <ol style={{ "--longest": `${longest()}ch` }}>
                            <For each={props.achievement.steps}>
                                {(one) => (
                                    <li
                                        data-state={stateOf(one)}
                                        style={{ "--share": stepShare(props.achievement) }}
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
                                        <Pay steps={[one]} />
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
