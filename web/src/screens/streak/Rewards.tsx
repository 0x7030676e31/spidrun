import { FIRST_WORN, headbandFor, STREAK_STEPS, type StreakStep } from "@spidrun/core";
import { For, Show } from "solid-js";

import { count } from "../../lib/format";
import { heatOf } from "../../lib/heat";
import { chestName } from "../../lib/rewardWords";
import { Bar } from "../../ui/Bar";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon, TickIcon } from "../../ui/icons";
import { Rho } from "../../ui/Rho";
import { FreezeArt } from "../../ui/rewardArt";
import styles from "./Rewards.module.scss";

/** What long streaks bring. Each is there once, so what counts as reached is the longest streak so far. */
export function Rewards(props: { streak: number; longest: number }) {
    const next = () => STREAK_STEPS.find(({ days }) => days > props.longest);

    return (
        <ul class={styles.rewards}>
            <For each={STREAK_STEPS}>
                {(step) => {
                    const isReached = () => step.days <= props.longest;
                    const isNext = () => step === next();

                    return (
                        <li data-far={(!isReached() && !isNext()) || undefined}>
                            <Rho
                                mood={isReached() ? "proud" : "happy"}
                                worn={{ ...FIRST_WORN, band: headbandFor(step.days) }}
                            />
                            <div>
                                <b>{step.days === 365 ? "A year" : `${count(step.days)} days`}</b>
                                <Brings step={step} />
                            </div>
                            <Show when={isReached()}>
                                <span class={styles.tick} role="img" aria-label="Reached">
                                    <TickIcon />
                                </span>
                            </Show>
                            <Show when={isNext()}>
                                <em>{count(step.days - props.streak)} to go</em>
                                <div
                                    class={styles.bar}
                                    style={{ "--go": heatOf(Math.max(1, props.streak)).ink }}
                                >
                                    <Bar share={props.streak / step.days} />
                                </div>
                            </Show>
                        </li>
                    );
                }}
            </For>
        </ul>
    );
}

function Brings(props: { step: StreakStep }) {
    return (
        <p>
            <Show when={props.step.freezes > 0}>
                <span role="img" aria-label="Streak freeze">
                    <FreezeArt />
                </span>
            </Show>
            <For each={props.step.chests}>
                {(tier) => (
                    <span role="img" aria-label={chestName(tier)}>
                        <ChestArt tier={tier} />
                    </span>
                )}
            </For>
            <Show when={props.step.coins > 0}>
                <span class={styles.coins}>
                    <CoinIcon />
                    {count(props.step.coins)}
                </span>
            </Show>
        </p>
    );
}
