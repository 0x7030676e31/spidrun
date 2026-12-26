import type { LevelPay, Tier } from "@spidrun/core";
import { createEffect, createSignal, For, onCleanup, onMount, Show } from "solid-js";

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
import { gulp, type Kind, landing, type Pace, stream } from "./stream";

/** As many coins fly for one level as can still be told apart, and fewer when more levels follow. */
const COINS: Record<Pace, number> = { whole: 8, brief: 4 };
/** The number comes to rest so long after the last coin, in ms. */
const RESTS = 180;
/** How long what came is written under it once all of it is in, in ms. */
const MORE = 1300;

/** Brings what a level pays from the gem to the top. It is over when all of it is counted in. */
export type Pay = (pay: LevelPay, pace: Pace) => Promise<void>;

interface PocketProps {
    /** All that the levels bring. */
    whole: LevelPay;
    /** What it comes out of, and what it comes out from behind of. */
    gem: () => Element;
    behind: () => Element;
    /** What the player has by now, with these. Left out when looking back. */
    owns?: { coins: number; chests: (tier: Tier) => number };
    /** The page's own. Hurried, everything is in at once. */
    show: Moments;
    /** All of it is in. */
    done: boolean;
    ref: (pay: Pay) => void;
}

/** What the player has, at the top. What each level brings flies there as the level comes. */
export function Pocket(props: PocketProps) {
    const { whole, owns, show } = props;
    const tiers = [...new Set(whole.chests)];
    const [coins, setCoins] = createSignal(0);
    const [chests, setChests] = createSignal<readonly Tier[]>([]);
    /** One came, of all that there will be in the end. */
    const come = (tier: Tier): number => chests().filter((one) => one === tier).length;
    const inEnd = (tier: Tier): number => whole.chests.filter((one) => one === tier).length;
    const hadCoins = (owns?.coins ?? whole.coins) - whole.coins;
    const hadChests = (tier: Tier): number => (owns ? owns.chests(tier) - inEnd(tier) : 0);
    const shelves = new Map<Tier, HTMLElement>();
    /** What was counted in of each, which can overlap. */
    const parts: number[] = [];
    const taken: (() => void)[] = [];
    let pocket!: HTMLDivElement;
    let purse!: HTMLSpanElement;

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

    const takeBackAll = (): void => {
        for (const takeBack of taken.splice(0)) {
            takeBack();
        }
    };

    const countIn = (part: number, now: number): void => {
        parts[part] = now;
        setCoins(Math.round(parts.reduce((sum, one) => sum + one, 0)));
    };

    const pay: Pay = async (pay, pace) => {
        const part = parts.push(0) - 1;
        const coin = purse.querySelector("svg");
        const many = COINS[pace];

        if (!show.isFast && coin) {
            await new Promise<void>((done) => {
                let left = many + pay.chests.length;
                const isIn = (): void => {
                    left--;

                    if (left === 0) {
                        void show.rest(RESTS).then(done);
                    }
                };
                // Hurried, it doesn't wait for them to land.
                void show.rest(60_000).then(done);

                const boxes = pay.chests.flatMap((tier): Kind[] => {
                    const chest = shelves.get(tier)?.querySelector("svg");

                    return chest
                        ? [
                              {
                                  thing: "chest",
                                  many: 1,
                                  art: chest,
                                  to: chest,
                                  land() {
                                      setChests([...chests(), tier]);
                                      takeIn(chest);
                                      feedback("claim");
                                      isIn();
                                  },
                              },
                          ]
                        : [];
                });
                const money: Kind = {
                    thing: "coin",
                    many,
                    art: coin,
                    to: coin,
                    land(nth) {
                        if (nth === 1) {
                            feedback("coin");
                            // It runs for as long as coins come in, in one go.
                            void show.move(landing(many, pace) + RESTS, (k) =>
                                countIn(part, pay.coins * smooth(k)),
                            );
                        }

                        if (nth < many || pace === "brief") {
                            gulp(coin, 1.14, 150);
                        } else {
                            takeIn(coin);
                        }

                        isIn();
                    },
                };

                taken.push(
                    stream({ kinds: [...boxes, money], from: props.gem(), behind: props.behind(), pace }),
                );
            });
        }

        countIn(part, pay.coins);

        if (show.isFast) {
            takeBackAll();
        }
    };

    createEffect(() => {
        if (props.done) {
            setCoins(whole.coins);
            setChests(whole.chests);
        }
    });

    onMount(() => {
        comeIn(pocket, 120, "translateY(-14px)", 300);
        props.ref(pay);
        onCleanup(takeBackAll);
    });

    return (
        <div ref={pocket} class={styles.pocket}>
            <For each={tiers}>
                {(tier) => (
                    <span
                        ref={(el) => shelves.set(tier, el)}
                        role="img"
                        aria-label={chestName(tier, hadChests(tier) + come(tier))}
                    >
                        <span class={styles.art}>
                            <i />
                            <ChestArt tier={tier} />
                        </span>
                        <b data-most={count(hadChests(tier) + inEnd(tier))}>
                            {count(hadChests(tier) + come(tier))}
                        </b>
                        <Show when={owns && come(tier) > 0}>
                            <More many={come(tier)} done={props.done} />
                        </Show>
                    </span>
                )}
            </For>
            <span
                ref={purse}
                role="img"
                aria-label={
                    owns ? `${count(hadCoins + coins())} decimals` : `${count(coins())} decimals more`
                }
            >
                <span class={styles.art}>
                    <i />
                    <CoinIcon />
                </span>
                <b data-most={`${owns ? "" : "+"}${count(hadCoins + whole.coins)}`}>
                    {owns ? "" : "+"}
                    {count(hadCoins + coins())}
                </b>
                <Show when={owns && coins() > 0}>
                    <More many={coins()} done={props.done} />
                </Show>
            </span>
        </div>
    );
}

/** What came, under what there is. Once that is read it goes, and the number above stays. */
function More(props: { many: number; done: boolean }) {
    let line!: HTMLElement;

    onMount(() => comeIn(line, 0, "translateY(-6px)", 300));
    createEffect(() => {
        if (props.done) {
            line.animate(
                { opacity: [1, 0], transform: ["none", isCalm() ? "none" : "translateY(-8px)"] },
                { delay: MORE, duration: 320, easing: "ease-in", fill: "forwards" },
            );
        }
    });

    return <small ref={line}>+{count(props.many)}</small>;
}
