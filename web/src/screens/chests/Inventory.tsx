import {
    type Booster,
    type BoosterOffer,
    type Boosters,
    type Chest,
    type Doubles,
    TAPS,
    TIERS,
    type Tier,
} from "@spidrun/core";
import { createMemo, createSignal, Index, onMount, Show } from "solid-js";

import type { Reply } from "../../account/account";
import { comeIn } from "../../lib/motion";
import { chestCount, chestName, TIER_NAMES } from "../../lib/rewardWords";
import { ChestArt } from "../../ui/chestArt";
import { Rho } from "../../ui/Rho";
import scroll from "../home/Page.module.scss";
import { PageHead } from "../profile/PageHead";
import { BoosterSale } from "./BoosterSale";
import { BoosterRows, Running, useRunning } from "./Boosters";
import styles from "./Inventory.module.scss";

/** A chest that was tapped but isn't open yet. */
export interface HalfOpen {
    chest: Chest;
    taps: number;
    /** What the taps have made of it. */
    tier: Tier;
}

interface InventoryProps {
    /** All that wait, the half-open ones too. */
    chests: readonly Chest[];
    half: readonly HalfOpen[];
    /** Several are being opened. The shelf stays as it was until what was in them is shown. */
    opening: boolean;
    onOpen: (chests: readonly Chest[]) => void;
    boosters: Boosters;
    onBoost: (booster: Booster) => Promise<Reply>;
    /** The one for sale, unless there were enough of them today. */
    offer: BoosterOffer | null;
    coins: number;
    onBuyBooster: () => Promise<Reply>;
    onBack: () => void;
}

/** What waits to be opened or started, and the boosters that are on. */
export function Inventory(props: InventoryProps) {
    let page!: HTMLElement;
    const running = useRunning(() => props.boosters);
    /** One that was just started, before its time is there. */
    const [coming, setComing] = createSignal<Doubles | null>(null);
    const shelf = createMemo(
        (before: Pick<InventoryProps, "chests" | "half" | "boosters">) =>
            props.opening ? before : { chests: props.chests, half: props.half, boosters: props.boosters },
        { chests: props.chests, half: props.half, boosters: props.boosters },
    );
    const shut = () => shelf().chests.filter(({ id }) => shelf().half.every(({ chest }) => chest.id !== id));
    const piles = () =>
        TIERS.map((tier) => ({ tier, chests: shut().filter((chest) => chest.tier === tier) })).filter(
            ({ chests }) => chests.length > 0,
        );
    /** A Crown chest is always opened by itself. */
    const pile = () => shelf().chests.filter(({ tier }) => tier !== "crown");

    onMount(() => {
        for (const [i, part] of [...page.children].entries()) {
            comeIn(part, 40 + 40 * i, "translateY(14px)", 260);
        }
    });

    return (
        <>
            <PageHead title="Inventory" onBack={props.onBack} />
            <main ref={page} class={`${scroll.page} ${styles.inventory}`}>
                <div class={styles.running}>
                    <Running ones={running} coming={coming()} />
                </div>
                <div class={scroll.title}>
                    <h2>Chests</h2>
                    <Show when={pile().length > 1}>
                        <button type="button" disabled={props.opening} onClick={() => props.onOpen(pile())}>
                            {props.opening
                                ? "Opening"
                                : pile().length === shelf().chests.length
                                  ? "Open all"
                                  : "Open"}{" "}
                            {pile().length}
                        </button>
                    </Show>
                </div>
                <Show
                    when={shelf().chests.length > 0}
                    fallback={
                        <div class={styles.none}>
                            <Rho mood="sleepy" />
                            <p>
                                Nothing to open right now. Harder quests, perfect passes, checkpoints,
                                achievements and every tenth level bring chests.
                            </p>
                        </div>
                    }
                >
                    <div class={styles.shelf}>
                        <Index each={shelf().half}>
                            {(half) => (
                                <button
                                    type="button"
                                    data-half
                                    aria-label={`${chestName(half().tier)}, ${left(half().taps)}`}
                                    onClick={() => props.onOpen([half().chest])}
                                >
                                    <ChestArt tier={half().tier} />
                                    <b>{TIER_NAMES[half().tier]}</b>
                                    <small>{left(half().taps)}</small>
                                </button>
                            )}
                        </Index>
                        <Index each={piles()}>
                            {(pile) => (
                                <button
                                    type="button"
                                    aria-label={chestName(pile().tier, pile().chests.length)}
                                    onClick={() => props.onOpen(pile().chests.slice(0, 1))}
                                >
                                    <ChestArt tier={pile().tier} />
                                    <b>{TIER_NAMES[pile().tier]}</b>
                                    <small>{chestCount(pile().chests.length)}</small>
                                </button>
                            )}
                        </Index>
                    </div>
                </Show>
                <div class={styles.boosters}>
                    <h2>Boosters</h2>
                    <BoosterRows
                        boosters={shelf().boosters}
                        ones={running}
                        onStart={props.onBoost}
                        onComing={(kind) => {
                            page.scrollTop = 0;
                            setComing(kind);
                        }}
                    />
                    <BoosterSale offer={props.offer} coins={props.coins} onBuy={props.onBuyBooster} />
                </div>
            </main>
        </>
    );
}

const left = (taps: number): string => (TAPS - taps === 1 ? "1 tap left" : `${TAPS - taps} taps left`);
