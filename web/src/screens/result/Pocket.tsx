import type { LevelPay } from "@spidrun/core";
import { createSignal, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn, isCalm } from "../../lib/motion";
import { chestName } from "../../lib/rewardWords";
import { whenChanged } from "../../lib/whenChanged";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon } from "../../ui/icons";
import { Reel } from "../../ui/Reel";
import styles from "./Pocket.module.scss";
import { toss } from "./toss";

/** As many coins fly as can still be told apart. */
const COINS = { least: 6, most: 14, worth: 9 } as const;

interface PocketProps {
    /** All that the levels bring, so everything has its place from the start. */
    whole: LevelPay;
    /** What came so far. */
    got: LevelPay;
    gem: () => Element;
    /** What the player has by now, with these: coins, and chests of the kind that comes. Left out when looking back. */
    owns?: { coins: number; chests: number };
    /** Nothing flies any more. */
    isFast: () => boolean;
}

/** What the player has, at the top, where all that a level brings flies to and is counted in. */
export function Pocket(props: PocketProps) {
    const [coins, setCoins] = createSignal(0);
    const [chests, setChests] = createSignal(0);
    /** From the first coin that got there to the last. */
    const [isCounting, setCounting] = createSignal(false);
    let pocket!: HTMLDivElement;
    let purse!: HTMLSpanElement;
    let shelf: HTMLSpanElement | undefined;
    let sent = { coins: 0, chests: 0 };

    /** What was there before any of it. */
    const had = {
        coins: (props.owns?.coins ?? props.whole.coins) - props.whole.coins,
        chests: (props.owns?.chests ?? props.whole.chests.length) - props.whole.chests.length,
    };

    /** The icon takes one in: every coin a little, the last one and a chest with a light around it. */
    const takeIn = (place: Element, isLast: boolean): void => {
        const art = place.querySelector("svg");

        if (isCalm() || !art) {
            return;
        }

        art.animate(
            isLast
                ? [
                      { transform: "none", easing: "ease-out" },
                      { transform: "scale(1.26, 1.06)", offset: 0.26, easing: "ease-in-out" },
                      { transform: "scale(0.94, 1.14)", offset: 0.6, easing: "ease-in-out" },
                      { transform: "none" },
                  ]
                : { transform: ["none", "scale(1.14)", "none"] },
            { duration: isLast ? 460 : 150 },
        );

        if (isLast) {
            place
                .querySelector("i")
                ?.animate(
                    { transform: ["scale(0.7)", "scale(2.1)"], opacity: [0.9, 0] },
                    { duration: 560, easing: "ease-out" },
                );
        }
    };

    const sendCoins = (more: number): void => {
        const many = Math.min(COINS.most, Math.max(COINS.least, Math.round(more / COINS.worth)));
        const upTo = (nth: number): number => Math.round((more * nth) / many);
        const art = purse.querySelector("svg") ?? purse;

        toss("coin", art, props.gem(), art, many, (nth) => {
            const isLast = nth === many;
            setCounting(!isLast);
            setCoins((now) => now + upTo(nth) - upTo(nth - 1));
            takeIn(purse, isLast);

            if (nth === 1 || isLast) {
                feedback("coin");
            }
        });
    };

    whenChanged(
        () => props.got,
        (now) => {
            const [more, others] = [now.coins - sent.coins, now.chests.length - sent.chests];

            if (sent.coins === 0) {
                comeIn(pocket, 0, "translateY(-14px)", 300);
            }

            sent = { coins: now.coins, chests: now.chests.length };

            if (props.isFast()) {
                setCoins((all) => all + more);
                setChests((all) => all + others);
                return;
            }

            if (more > 0) {
                sendCoins(more);
            }

            const art = shelf?.querySelector("svg");

            if (others > 0 && shelf && art) {
                const to = shelf;

                toss("chest", art, props.gem(), art, 1, () => {
                    setChests((all) => all + others);
                    takeIn(to, true);
                    feedback("claim");
                });
            }
        },
    );

    const sayCoins = () =>
        props.owns ? `${count(had.coins + coins())} decimals` : `${count(coins())} decimals more`;

    return (
        <div ref={pocket} class={styles.pocket} data-empty={props.got.coins === 0 || undefined}>
            <Show when={props.whole.chests.at(-1)}>
                {(tier) => (
                    <span
                        ref={(el) => (shelf = el)}
                        data-empty={props.got.chests.length === 0 || undefined}
                        role="img"
                        aria-label={chestName(tier(), had.chests + chests())}
                    >
                        <span class={styles.art}>
                            <i />
                            <ChestArt tier={tier()} />
                        </span>
                        <b>
                            <Reel value={had.chests + chests()} />
                        </b>
                        <Show when={props.owns && chests() > 0}>
                            <More many={chests()} />
                        </Show>
                    </span>
                )}
            </Show>
            <span ref={purse} role="img" aria-label={sayCoins()} data-counting={isCounting() || undefined}>
                <span class={styles.art}>
                    <i />
                    <CoinIcon />
                </span>
                <b>
                    <Show when={!props.owns}>+</Show>
                    <Reel value={had.coins + coins()} />
                </b>
                <Show when={props.owns && coins() > 0}>
                    <More many={coins()} />
                </Show>
            </span>
        </div>
    );
}

/** What came, under what there is. */
function More(props: { many: number }) {
    let line!: HTMLElement;

    onMount(() => comeIn(line, 0, "translateY(-10px) scale(0.7)", 260));

    return <small ref={line}>+{count(props.many)}</small>;
}
