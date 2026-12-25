import { type ItemId, itemOf } from "@spidrun/core";

import { count } from "../../lib/format";
import { ITEM_NAMES } from "../../lib/rewardWords";
import { Bar } from "../../ui/Bar";
import { WearArt } from "./WearArt";
import styles from "./Wish.module.scss";

/** What the player saves up for and how far they are. A tap goes to it. */
export function Wish(props: { item: ItemId; coins: number; ready: boolean; onOpen: () => void }) {
    const price = () => itemOf(props.item).price ?? 0;
    const words = () => `${count(Math.min(props.coins, price()))} / ${count(price())}`;

    return (
        <button
            type="button"
            class={styles.wish}
            data-ready={props.ready || undefined}
            aria-label={`Saving for ${ITEM_NAMES[props.item]}, ${props.ready ? "ready to buy" : `${words()} decimals`}`}
            onClick={() => props.onOpen()}
        >
            <span>
                <WearArt item={props.item} />
            </span>
            <span>
                <b>{props.ready ? "Ready to buy" : words()}</b>
                <Bar size="thin" share={props.coins / price()} />
            </span>
        </button>
    );
}
