import { type BoosterOffer, FOR_SALE } from "@spidrun/core";
import { createSignal, Show } from "solid-js";

import type { Reply } from "../../account/account";
import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { boostMinutes, boostName } from "../../lib/rewardWords";
import { BuySheet, type Offer } from "../../ui/BuySheet";
import { CoinIcon } from "../../ui/icons";
import { BoostArt } from "../../ui/rewardArt";
import rows from "../profile/Rows.module.scss";
import styles from "./Boosters.module.scss";

/** The one booster that can be bought. Each one more on a day costs more. */
export function BoosterSale(props: {
    offer: BoosterOffer | null;
    coins: number;
    onBuy: () => Promise<Reply>;
}) {
    const [buying, setBuying] = createSignal<Offer | null>(null);
    const missing = () => (props.offer?.price ?? 0) - props.coins;
    const noteOf = ({ left }: BoosterOffer): string =>
        missing() > 0
            ? `${count(missing())} more needed`
            : `${boostMinutes(FOR_SALE)} minutes, ${left} left today`;

    /** The player may have one of the same name right above it. */
    const spoken = (): string =>
        [
            `Buy ${boostName(FOR_SALE)}`,
            ...(props.offer
                ? [noteOf(props.offer), `${count(props.offer.price)} decimals`]
                : ["no more today"]),
        ].join(", ");

    return (
        <div class={rows.rows}>
            <button
                type="button"
                aria-label={spoken()}
                disabled={!props.offer || missing() > 0}
                onClick={() =>
                    props.offer &&
                    setBuying({
                        name: `${boostName(FOR_SALE)}, ${boostMinutes(FOR_SALE)} minutes`,
                        price: props.offer.price,
                        art: () => <BoostArt boost={FOR_SALE} />,
                    })
                }
            >
                <span class={styles.flask}>
                    <BoostArt boost={FOR_SALE} />
                </span>
                <span class={rows.two}>
                    <b>{boostName(FOR_SALE)}</b>
                    <small>
                        <Show when={props.offer} fallback="No more today">
                            {(offer) => <>{noteOf(offer())}</>}
                        </Show>
                    </small>
                </span>
                <Show when={props.offer}>
                    {(offer) => (
                        <span class={styles.price}>
                            <CoinIcon />
                            {count(offer().price)}
                        </span>
                    )}
                </Show>
            </button>
            <BuySheet
                offer={buying()}
                coins={props.coins}
                onBuy={props.onBuy}
                onBought={() => {
                    setBuying(null);
                    feedback("claim");
                }}
                onClose={() => setBuying(null)}
            />
        </div>
    );
}
