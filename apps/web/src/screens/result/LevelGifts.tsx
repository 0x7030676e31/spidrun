import { levelPay } from "@spidrun/core";
import { Show } from "solid-js";

import { count } from "../../lib/format";
import { chestName } from "../../lib/rewardWords";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon } from "../../ui/icons";
import styles from "./LevelGifts.module.scss";

/** What a tenth level brings. */
export function LevelGifts(props: { level: number }) {
    const pay = () => levelPay(props.level);

    return (
        <div class={styles.gifts}>
            <div>
                <CoinIcon />
                <b>+{count(pay().coins)}</b>
            </div>
            <Show when={pay().chests[0]}>
                {(tier) => (
                    <div>
                        <ChestArt tier={tier()} />
                        <b>{chestName(tier(), pay().chests.length)}</b>
                    </div>
                )}
            </Show>
        </div>
    );
}
