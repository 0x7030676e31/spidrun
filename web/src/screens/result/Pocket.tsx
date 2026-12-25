import type { LevelPay } from "@spidrun/core";
import { createSignal, onCleanup, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn } from "../../lib/motion";
import { chestName } from "../../lib/rewardWords";
import type { Show as Moments } from "../../lib/show";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon } from "../../ui/icons";
import { Reel } from "../../ui/Reel";
import styles from "./Pocket.module.scss";
import { gulp, leaving, stream } from "./stream";

/** As many coins fly as can still be told apart. */
const COINS = { least: 7, most: 14, worth: 9 } as const;
/** It is there before the first coin comes. */
const THERE = 220;

interface PocketProps {
    /** All that the levels bring. */
    pay: LevelPay;
    /** What it comes out of, and what it comes out from behind of. */
    gem: Element;
    behind: Element;
    /** What the player has by now, with these: coins, and chests of the kind that comes. Left out when looking back. */
    owns?: { coins: number; chests: number };
    /** The page's own. Hurried, everything is in at once. */
    show: Moments;
    onIn: () => void;
}

/** What the player has, at the top. All that a level brings flies there in a stream and is counted in. */
export function Pocket(props: PocketProps) {
    const { pay, owns, show } = props;
    const [coins, setCoins] = createSignal(0);
    const [chests, setChests] = createSignal(0);
    const isCounting = () => coins() > 0 && coins() < pay.coins;
    let pocket!: HTMLDivElement;
    let purse!: HTMLSpanElement;
    let shelf: HTMLSpanElement | undefined;

    /** What was there before any of it. */
    const had = {
        coins: (owns?.coins ?? pay.coins) - pay.coins,
        chests: (owns?.chests ?? pay.chests.length) - pay.chests.length,
    };

    /** The last one, with a light around it. */
    const takeIn = (icon: Element): void => {
        gulp(icon, 1.24, 420);
        icon.parentElement
            ?.querySelector("i")
            ?.animate(
                { transform: ["scale(0.7)", "scale(2.1)"], opacity: [0.9, 0] },
                { duration: 560, easing: "ease-out" },
            );
    };

    const run = async (): Promise<void> => {
        const taken: (() => void)[] = [];
        const { gem, behind } = props;
        const many = Math.min(COINS.most, Math.max(COINS.least, Math.round(pay.coins / COINS.worth)));
        const coin = purse.querySelector("svg");
        const chest = shelf?.querySelector("svg");
        onCleanup(() => {
            for (const takeBack of taken) {
                takeBack();
            }
        });

        comeIn(pocket, 0, "translateY(-14px)", 300);
        await show.rest(THERE);

        await new Promise<void>((done) => {
            if (show.isFast || !coin) {
                done();
                return;
            }

            const left = pay.chests.length;
            // Hurried, it doesn't wait for them to land.
            void show.rest(60_000).then(done);
            gulp(gem, 1.05, 300);
            taken.push(
                stream({
                    thing: "coin",
                    many,
                    art: coin,
                    from: gem,
                    to: coin,
                    behind,
                    land(nth) {
                        setCoins(Math.round((pay.coins * nth) / many));

                        if (nth === 1 || nth === many) {
                            feedback("coin");
                        }

                        if (nth < many) {
                            gulp(coin, 1.12, 120);
                        } else {
                            takeIn(coin);

                            if (left === 0) {
                                done();
                            }
                        }
                    },
                }),
            );

            if (chest) {
                void show.rest(leaving("coin", many) + 160).then(() => {
                    if (show.isFast) {
                        return;
                    }

                    gulp(gem, 1.07, 340);
                    taken.push(
                        stream({
                            thing: "chest",
                            many: left,
                            art: chest,
                            from: gem,
                            to: chest,
                            behind,
                            land(nth) {
                                setChests(nth);
                                takeIn(chest);
                                feedback("claim");

                                if (nth === left) {
                                    done();
                                }
                            },
                        }),
                    );
                });
            }
        });

        for (const takeBack of taken) {
            takeBack();
        }

        setCoins(pay.coins);
        setChests(pay.chests.length);
        props.onIn();
    };

    onMount(() => void run());

    return (
        <div ref={pocket} class={styles.pocket}>
            <Show when={pay.chests.at(-1)}>
                {(tier) => (
                    <span
                        ref={(el) => (shelf = el)}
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
                        <Show when={owns && chests() > 0}>
                            <More many={chests()} />
                        </Show>
                    </span>
                )}
            </Show>
            <span
                ref={purse}
                role="img"
                aria-label={
                    owns ? `${count(had.coins + coins())} decimals` : `${count(coins())} decimals more`
                }
                data-counting={isCounting() || undefined}
            >
                <span class={styles.art}>
                    <i />
                    <CoinIcon />
                </span>
                <b>
                    <Show when={!owns}>+</Show>
                    <Reel value={had.coins + coins()} />
                </b>
                <Show when={owns && coins() > 0}>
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
