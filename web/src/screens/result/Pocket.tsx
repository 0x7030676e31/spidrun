import type { LevelPay } from "@spidrun/core";
import { createSignal, onCleanup, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn, isCalm } from "../../lib/motion";
import { chestName } from "../../lib/rewardWords";
import type { Show as Moments } from "../../lib/show";
import { smooth } from "../../lib/timeline";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon } from "../../ui/icons";
import { sparks } from "../../ui/sparks";
import styles from "./Pocket.module.scss";
import { gulp, type Kind, landing, stream } from "./stream";

/** As many coins fly as can still be told apart. */
const COINS = { least: 7, most: 12, worth: 12 } as const;
/** The number comes to rest so long after the last coin, in ms. */
const RESTS = 180;
/** How long what came is written under it, in ms. */
const MORE = 1900;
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
    /** The first coin is in, so it can say how many there are. */
    const [isComing, setComing] = createSignal(false);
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
        const holder = icon.parentElement;
        gulp(icon, 1.3, 420);

        if (holder && !show.isFast) {
            sparks(holder, "var(--gold)");
        }

        holder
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

            const boxes = pay.chests.length;
            let left = many + (chest ? boxes : 0);
            const isIn = (): void => {
                left--;

                if (left === 0) {
                    void show.rest(RESTS).then(done);
                }
            };
            // Hurried, it doesn't wait for them to land.
            void show.rest(60_000).then(done);
            gulp(gem, 1.06, 320);

            const kinds: Kind[] = [
                {
                    thing: "coin",
                    many,
                    art: coin,
                    to: coin,
                    land(nth) {
                        if (nth === 1) {
                            feedback("coin");
                            setComing(true);
                            // It runs for as long as coins come in, in one go.
                            void show.move(landing(many) + RESTS, (k) =>
                                setCoins(Math.round(pay.coins * smooth(k))),
                            );
                        }

                        if (nth < many) {
                            gulp(coin, 1.14, 150);
                        } else {
                            takeIn(coin);
                        }

                        isIn();
                    },
                },
            ];

            if (chest) {
                kinds.push({
                    thing: "chest",
                    many: boxes,
                    art: chest,
                    to: chest,
                    land(nth) {
                        setChests(nth);

                        if (nth < boxes) {
                            gulp(chest, 1.14, 150);
                        } else {
                            takeIn(chest);
                            feedback("claim");
                        }

                        isIn();
                    },
                });
            }

            taken.push(stream({ kinds, from: gem, behind }));
        });

        for (const takeBack of taken) {
            takeBack();
        }

        setComing(true);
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
                        <b data-most={count(had.chests + pay.chests.length)}>
                            {count(had.chests + chests())}
                        </b>
                        <Show when={owns && chests() > 0}>
                            <More many={pay.chests.length} />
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
            >
                <span class={styles.art}>
                    <i />
                    <CoinIcon />
                </span>
                <b data-most={`${owns ? "" : "+"}${count(had.coins + pay.coins)}`}>
                    {owns ? "" : "+"}
                    {count(had.coins + coins())}
                </b>
                <Show when={owns && isComing()}>
                    <More many={pay.coins} />
                </Show>
            </span>
        </div>
    );
}

/** What came, under what there is. Once that is read it goes, and the number above stays. */
function More(props: { many: number }) {
    let line!: HTMLElement;

    onMount(() => {
        comeIn(line, 0, "translateY(-6px)", 300);
        line.animate(
            { opacity: [1, 0], transform: ["none", isCalm() ? "none" : "translateY(-8px)"] },
            { delay: MORE, duration: 320, easing: "ease-in", fill: "forwards" },
        );
    });

    return <small ref={line}>+{count(props.many)}</small>;
}
