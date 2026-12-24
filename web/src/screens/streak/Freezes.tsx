import { freezePrice } from "@spidrun/core";
import { createSignal, For, Show } from "solid-js";

import type { Reply } from "../../account/account";
import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { isCalm } from "../../lib/motion";
import { BuySheet, type Offer } from "../../ui/BuySheet";
import { CoinIcon } from "../../ui/icons";
import { FreezeArt } from "../../ui/rewardArt";
import styles from "./Freezes.module.scss";

const PLACES = [0, 1, 2];

interface FreezesProps {
    held: number;
    coins: number;
    onBuy: () => Promise<Reply>;
}

/** How many there are and the next one to buy. */
export function Freezes(props: FreezesProps) {
    let places!: HTMLDivElement;
    const [offer, setOffer] = createSignal<Offer | null>(null);
    const price = () => freezePrice(props.held);
    const missing = () => (price() ?? 0) - props.coins;

    /** The new one drops into its place. */
    const bought = (): void => {
        setOffer(null);
        feedback("claim");
        const place = places.children[props.held - 1];
        place?.scrollIntoView({ block: "nearest" });

        if (!isCalm()) {
            place?.animate(
                [
                    { transform: "translateY(-26px) scale(0.6)", opacity: 0 },
                    { transform: "translateY(0) scale(1.12, 0.9)", opacity: 1, offset: 0.55 },
                    { transform: "scale(0.97, 1.04)", offset: 0.78 },
                    { transform: "none" },
                ],
                { duration: 520, delay: 120, fill: "backwards", easing: "ease-out" },
            );
        }
    };

    return (
        <div class={styles.freezes}>
            <div
                ref={places}
                class={styles.places}
                role="img"
                aria-label={`${count(props.held)} ${props.held === 1 ? "freeze" : "freezes"} ready`}
            >
                <For each={PLACES}>
                    {(i) => (
                        <span data-none={i >= props.held || undefined}>
                            <FreezeArt />
                        </span>
                    )}
                </For>
                <Show when={props.held > PLACES.length}>
                    <b>+{count(props.held - PLACES.length)}</b>
                </Show>
            </div>
            <p>Miss a day and one is used for you, so your streak goes on.</p>
            <Show
                when={price()}
                fallback={
                    <p>
                        You can buy one again once you have fewer than three. Chests and rewards can still add
                        more.
                    </p>
                }
            >
                {(cost) => (
                    <>
                        <button
                            type="button"
                            class={styles.get}
                            disabled={missing() > 0}
                            onClick={() =>
                                setOffer({ name: "Streak freeze", price: cost(), art: () => <FreezeArt /> })
                            }
                        >
                            <span>Get one</span>
                            <span>
                                <CoinIcon />
                                {count(cost())}
                            </span>
                        </button>
                        <Show when={missing() > 0}>
                            <small>{count(missing())} more needed</small>
                        </Show>
                    </>
                )}
            </Show>
            <BuySheet
                offer={offer()}
                coins={props.coins}
                onBuy={props.onBuy}
                onBought={bought}
                onClose={() => setOffer(null)}
            />
        </div>
    );
}
