import { type LevelPay, levelPay, type Tier } from "@spidrun/core";
import { createSignal, For, Index, onMount, Show } from "solid-js";

import { designOf, type OptionOf } from "../../dev/designs";
import { counting } from "../../lib/counting";
import { count } from "../../lib/format";
import { comeIn, isCalm } from "../../lib/motion";
import { between } from "../../lib/random";
import { chestCount, chestName } from "../../lib/rewardWords";
import { whenChanged } from "../../lib/whenChanged";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon } from "../../ui/icons";
import styles from "./LevelGifts.module.scss";
import { toss } from "./toss";

export type GiftLook = OptionOf<"gifts">;

/** How the coins and chests of a level are shown. */
export const giftLook = (): GiftLook => (__DEV_UI__ ? designOf("gifts") : "pocket");

interface GiftsProps {
    /** All that the levels bring, so everything has its place from the start. */
    whole: LevelPay;
    /** What came so far. */
    got: LevelPay;
}

export const chestsIn = ({ chests }: LevelPay, tier: Tier): number =>
    chests.filter((one) => one === tier).length;

/** Small lines under the bar. */
export function LineGifts(props: GiftsProps) {
    return (
        <div class={styles.line}>
            <p data-empty={props.got.coins === 0 || undefined}>
                <CoinIcon />
                <b>+{count(props.got.coins || props.whole.coins)}</b>
            </p>
            <Show when={props.whole.chests.length > 0}>
                <ul>
                    <For each={[...new Set(props.whole.chests)]}>
                        {(tier) => {
                            const has = () => chestsIn(props.got, tier);

                            return (
                                <li data-tier={tier} data-empty={has() === 0 || undefined}>
                                    <ChestArt tier={tier} />
                                    <b>{chestName(tier, has() || chestsIn(props.whole, tier))}</b>
                                </li>
                            );
                        }}
                    </For>
                </ul>
            </Show>
        </div>
    );
}

interface PocketProps extends GiftsProps {
    gem: () => Element;
    /** The coins the player has by now, with these. Left out when looking back at a level. */
    balance?: number;
    /** Nothing flies any more. */
    isFast: () => boolean;
}

/** What the player has, at the top, where it all flies to. */
export function PocketGifts(props: PocketProps) {
    const [landed, setLanded] = createSignal<LevelPay>({ coins: 0, chests: [] });
    const coins = counting(
        () => (props.balance ?? props.whole.coins) - props.whole.coins + landed().coins,
        700,
    );
    let pocket!: HTMLDivElement;
    let purse!: HTMLSpanElement;
    let shelf: HTMLSpanElement | undefined;
    let sent = { coins: 0, chests: 0 };

    const bump = (el: Element): void => {
        if (!isCalm()) {
            el.animate(
                { transform: ["none", "scale(1.22)", "none"], offset: [0, 0.35, 1] },
                { duration: 380, easing: "ease-out" },
            );
        }
    };

    const send = async (thing: "coin" | "chest", to: Element, many: number, now: LevelPay): Promise<void> => {
        const art = to.querySelector("svg");

        if (art && !props.isFast()) {
            await toss(thing, art, props.gem(), art, many);
        }

        // Two of them can be on their way at once, and then the later one has it all.
        setLanded((before) => ({
            coins: Math.max(before.coins, thing === "coin" ? now.coins : 0),
            chests:
                thing === "chest" && now.chests.length > before.chests.length ? now.chests : before.chests,
        }));

        if (!props.isFast()) {
            bump(art ?? to);
        }
    };

    whenChanged(
        () => props.got,
        (now) => {
            const [more, chests] = [now.coins - sent.coins, now.chests.length - sent.chests];

            if (sent.coins === 0) {
                comeIn(pocket, 0, "translateY(-14px)", 300);
            }

            sent = { coins: now.coins, chests: now.chests.length };

            if (more > 0) {
                void send("coin", purse, Math.min(14, Math.max(5, Math.round(more / 9))), now);
            }

            if (chests > 0 && shelf) {
                void send("chest", shelf, 1, now);
            }
        },
    );

    return (
        <div ref={pocket} class={styles.pocket} data-empty={props.got.coins === 0 || undefined}>
            <Show when={props.whole.chests.at(-1)}>
                {(tier) => (
                    <span ref={(el) => (shelf = el)} data-empty={landed().chests.length === 0 || undefined}>
                        <ChestArt tier={tier()} />
                        <b>+{landed().chests.length || props.whole.chests.length}</b>
                    </span>
                )}
            </Show>
            <span ref={purse}>
                <CoinIcon />
                <b>{props.balance === undefined ? `+${count(coins())}` : count(coins())}</b>
            </span>
            <Show when={props.balance !== undefined}>
                <small>+{count(props.got.coins)}</small>
            </Show>
        </div>
    );
}

/** How many decimals one coin of the heap stands for, and the most coins in it. */
const HEAP = { worth: 5, most: 24 } as const;
const COIN = { wide: 21, high: 11 } as const;

/** Where each coin of a heap lies, from its foot up, in px from the middle of the foot. */
function heapOf(many: number): [number, number][] {
    const places: [number, number][] = [];
    let wide = Math.ceil((Math.sqrt(8 * many + 1) - 1) / 2) + 1;

    for (let row = 0; places.length < many; row++, wide--) {
        for (let i = 0; i < Math.max(1, wide) && places.length < many; i++) {
            places.push([(i - (Math.max(1, wide) - 1) / 2) * COIN.wide, row * COIN.high]);
        }
    }

    return places;
}

/** Coins fall out of the gem and lie at its foot, with the chests beside them. */
export function HeapGifts(props: GiftsProps & { isFast: () => boolean }) {
    const many = () => Math.min(HEAP.most, Math.ceil(props.got.coins / HEAP.worth));
    const places = heapOf(Math.min(HEAP.most, Math.ceil(props.whole.coins / HEAP.worth)));

    let heap!: HTMLDivElement;

    /** Out of the gem above the middle, up a little, and down to where it lies. */
    const fall = (el: Element, delay: number, spread: number): void => {
        if (isCalm() || props.isFast()) {
            return;
        }

        const place = el.getBoundingClientRect();
        const away = heap.getBoundingClientRect();
        const x = away.left + away.width / 2 - place.left - place.width / 2;
        const aside = x / 2 + between(-spread, spread);

        el.animate(
            [
                { transform: `translate(${x}px, -150px) scale(0.4)`, opacity: 0, easing: "ease-out" },
                {
                    transform: `translate(${aside}px, ${-190 - between(0, spread)}px)`,
                    opacity: 1,
                    offset: 0.3,
                    easing: "ease-in",
                },
                { transform: "none", offset: 0.76, easing: "ease-out" },
                { transform: "translateY(-9px)", offset: 0.87, easing: "ease-in" },
                { transform: "none" },
            ],
            { duration: 760, delay, fill: "backwards" },
        );
    };

    return (
        <div ref={heap} class={styles.heap}>
            <For each={props.got.chests}>
                {(tier, i) => (
                    <span
                        ref={(el) => onMount(() => fall(el, 0, 0))}
                        class={styles.chest}
                        style={{ "z-index": 10 - i() }}
                    >
                        <ChestArt tier={tier} />
                    </span>
                )}
            </For>
            <span
                class={styles.coins}
                style={{ width: `${COIN.wide * (new Set(places.map(([x]) => x)).size / 2 + 1)}px` }}
            >
                <For each={places.slice(0, many())}>
                    {([x, y], i) => (
                        <i
                            ref={(el) => onMount(() => fall(el, i() * 32, 34))}
                            style={{ left: `calc(50% + ${x}px)`, bottom: `${y}px` }}
                        >
                            <CoinIcon />
                        </i>
                    )}
                </For>
            </span>
            <Show when={props.got.coins > 0}>
                <b ref={(el) => onMount(() => props.isFast() || comeIn(el, 700))}>
                    +{count(props.got.coins)}
                </b>
            </Show>
        </div>
    );
}

/** Levels shown behind the current one, and in front of it. */
const SEEN = { behind: 2, ahead: 4 } as const;

/** The bar as a road through the levels: what each of them brings stands on it. */
export function RoadGifts(props: { level: number; share: number; first: number }) {
    const stops = () =>
        Array.from({ length: SEEN.behind + SEEN.ahead + 1 }, (_, i) => props.level - SEEN.behind + i).filter(
            (level) => level > 0,
        );

    return (
        <div class={styles.road} aria-hidden="true">
            <div class={styles.lane} style={{ "--at": props.level - props.first }}>
                <For each={stops()}>
                    {(level) => {
                        const pay = levelPay(level);
                        const share = () =>
                            level < props.level ? 1 : level === props.level ? props.share : 0;

                        return (
                            <div
                                class={styles.stop}
                                style={{ "--n": level - props.first }}
                                data-done={level <= props.level || undefined}
                                data-new={(level > props.first && level === props.level) || undefined}
                            >
                                <span class={styles.way}>
                                    <i style={{ transform: `translateX(${100 * (share() - 1)}%)` }} />
                                </span>
                                <span class={styles.gift}>
                                    <Show when={pay.coins > 0}>
                                        <Show when={pay.chests.at(-1)} fallback={<CoinIcon />}>
                                            {(tier) => <ChestArt tier={tier()} />}
                                        </Show>
                                    </Show>
                                </span>
                                <b>{pay.coins > 0 ? `+${pay.coins}` : ""}</b>
                                <small>{count(level)}</small>
                            </div>
                        );
                    }}
                </For>
            </div>
        </div>
    );
}

/** What is on the button that claims it all. */
export function ClaimFace(props: { pay: LevelPay }) {
    return (
        <span class={styles.claim} aria-hidden="true">
            Claim
            <CoinIcon />
            {count(props.pay.coins)}
            <Show when={props.pay.chests.length > 0}>
                <span>+</span>
            </Show>
            <Index each={props.pay.chests}>{(tier) => <ChestArt tier={tier()} />}</Index>
        </span>
    );
}

export function claimWords({ coins, chests }: LevelPay): string {
    return `Claim ${count(coins)}${chests.length > 0 ? ` and ${chestCount(chests.length)}` : ""}`;
}
