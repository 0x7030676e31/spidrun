import { createSignal, type JSX, Show } from "solid-js";

import type { Reply } from "../account/account";
import { count } from "../lib/format";
import { linger } from "../lib/linger";
import { Button } from "./Button";
import styles from "./BuySheet.module.scss";
import { CoinIcon } from "./icons";
import { Sheet } from "./Sheet";
import { Unfold } from "./Unfold";

const FAILED: Record<Exclude<Reply, "done">, string> = {
    gone: "Something changed on another device, so nothing was bought.",
    away: "No connection, so nothing was bought.",
};

/** Something for sale. */
export interface Offer {
    name: string;
    /** In coins. */
    price: number;
    art: () => JSX.Element;
}

interface BuySheetProps {
    offer: Offer | null;
    coins: number;
    onBuy: () => Promise<Reply>;
    onBought: () => void;
    onClose: () => void;
}

/** What it costs and what is left after it, before anything is paid. */
export function BuySheet(props: BuySheetProps) {
    const held = linger(() => props.offer, 170);
    const [isBusy, setBusy] = createSignal(false);

    return (
        <Sheet
            open={props.offer !== null}
            cross={!isBusy()}
            title={held.shown()?.name ?? ""}
            onClose={() => !isBusy() && props.onClose()}
        >
            <Show when={held.shown()} keyed>
                {(offer) => <Inside {...props} offer={offer} isBusy={isBusy()} onBusy={setBusy} />}
            </Show>
        </Sheet>
    );
}

function Inside(
    props: Omit<BuySheetProps, "offer"> & {
        offer: Offer;
        isBusy: boolean;
        onBusy: (isBusy: boolean) => void;
    },
) {
    const { price, art } = props.offer;
    // As it was when the sheet came up: it is paid before the sheet goes.
    const left = props.coins - price;
    const [trouble, setTrouble] = createSignal<string | null>(null);

    const buy = async (): Promise<void> => {
        if (props.isBusy) {
            return;
        }

        props.onBusy(true);
        setTrouble(null);
        const reply = await props.onBuy();
        props.onBusy(false);

        if (reply === "done") {
            props.onBought();
        } else {
            setTrouble(FAILED[reply]);
        }
    };

    return (
        <div class={styles.buy}>
            <div class={styles.art}>{art()}</div>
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
                        {words()}
                    </p>
                )}
            </Unfold>
        </div>
    );
}
