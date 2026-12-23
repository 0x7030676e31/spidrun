import { type ItemId, itemOf } from "@spidrun/core";
import { createSignal, Show } from "solid-js";

import type { Reply } from "../../account/account";
import { count } from "../../lib/format";
import { linger } from "../../lib/linger";
import { ITEM_NAMES } from "../../lib/rewardWords";
import { Button } from "../../ui/Button";
import { CoinIcon } from "../../ui/icons";
import { Sheet } from "../../ui/Sheet";
import { Unfold } from "../../ui/Unfold";
import styles from "./BuySheet.module.scss";
import { WearArt } from "./WearArt";

const FAILED: Record<Exclude<Reply, "done">, string> = {
    gone: "Something changed on another device, so nothing was bought.",
    away: "No connection, so nothing was bought.",
};

interface BuySheetProps {
    item: ItemId | null;
    coins: number;
    onBuy: (item: ItemId) => Promise<Reply>;
    onBought: () => void;
    onClose: () => void;
}

/** What it costs and what is left after it, before anything is paid. */
export function BuySheet(props: BuySheetProps) {
    const held = linger(() => props.item, 170);
    const [isBusy, setBusy] = createSignal(false);

    return (
        <Sheet
            open={props.item !== null}
            cross={!isBusy()}
            title={nameOf(held.shown())}
            onClose={() => !isBusy() && props.onClose()}
        >
            <Show when={held.shown()} keyed>
                {(item) => <Inside {...props} item={item} isBusy={isBusy()} onBusy={setBusy} />}
            </Show>
        </Sheet>
    );
}

const nameOf = (item: ItemId | null): string => (item ? ITEM_NAMES[item] : "");

function Inside(
    props: Omit<BuySheetProps, "item"> & {
        item: ItemId;
        isBusy: boolean;
        onBusy: (isBusy: boolean) => void;
    },
) {
    const price = itemOf(props.item).price ?? 0;
    // As it was when the sheet came up: it is paid before the sheet goes.
    const left = props.coins - price;
    const [trouble, setTrouble] = createSignal<string | null>(null);

    const buy = async (): Promise<void> => {
        if (props.isBusy) {
            return;
        }

        props.onBusy(true);
        setTrouble(null);
        const reply = await props.onBuy(props.item);
        props.onBusy(false);

        if (reply === "done") {
            props.onBought();
        } else {
            setTrouble(FAILED[reply]);
        }
    };

    return (
        <div class={styles.buy}>
            <div class={styles.art}>
                <WearArt item={props.item} />
            </div>
            <dl>
                <div>
                    <dt>Price</dt>
                    <dd>
                        <CoinIcon />
                        {count(price)}
                    </dd>
                </div>
                <div>
                    <dt>You'll have left</dt>
                    <dd>
                        <CoinIcon />
                        {count(left)}
                    </dd>
                </div>
            </dl>
            <Button kind="main" disabled={props.isBusy} onClick={() => void buy()}>
                Buy
            </Button>
            <Unfold when={trouble()}>
                {(words) => (
                    <p class={styles.trouble} role="alert">
                        {words}
                    </p>
                )}
            </Unfold>
        </div>
    );
}
