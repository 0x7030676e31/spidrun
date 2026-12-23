import type { Tier } from "@spidrun/core";
import { Show } from "solid-js";

import { count } from "../../lib/format";
import { chestName } from "../../lib/rewardWords";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon } from "../../ui/icons";
import { FreezeArt } from "../../ui/rewardArt";
import styles from "./Gifts.module.scss";

interface GiftsProps {
    coins: number;
    /** All of one kind. */
    chests: readonly Tier[];
    freezes?: number;
}

/** What a tenth level or a long streak brings, side by side. */
export function Gifts(props: GiftsProps) {
    return (
        <div
            class={styles.gifts}
            data-many={(props.freezes && props.coins > 0 && props.chests.length > 0) || undefined}
        >
            <Show when={props.freezes}>
                <div>
                    <FreezeArt />
                    <b>Freeze</b>
                </div>
            </Show>
            <Show when={props.coins > 0}>
                <div>
                    <CoinIcon />
                    <b>+{count(props.coins)}</b>
                </div>
            </Show>
            <Show when={props.chests[0]}>
                {(tier) => (
                    <div>
                        <ChestArt tier={tier()} />
                        <b>{chestName(tier(), props.chests.length)}</b>
                    </div>
                )}
            </Show>
        </div>
    );
}
