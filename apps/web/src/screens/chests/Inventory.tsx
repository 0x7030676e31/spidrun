import { type Chest, TAPS, TIERS, type Tier } from "@spidrun/core";
import { For, onMount, Show } from "solid-js";

import { comeIn } from "../../lib/motion";
import { chestCount, chestName, TIER_NAMES } from "../../lib/rewardWords";
import { ChestArt } from "../../ui/chestArt";
import { Rho } from "../../ui/Rho";
import scroll from "../home/Page.module.scss";
import { PageHead } from "../profile/PageHead";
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
    onOpen: (chests: readonly Chest[]) => void;
    onBack: () => void;
}

/** What waits to be opened. */
export function Inventory(props: InventoryProps) {
    let page!: HTMLElement;
    const shut = () => props.chests.filter(({ id }) => props.half.every(({ chest }) => chest.id !== id));
    const piles = () =>
        TIERS.map((tier) => ({ tier, chests: shut().filter((chest) => chest.tier === tier) })).filter(
            ({ chests }) => chests.length > 0,
        );
    /** A Crown chest is always opened by itself. */
    const pile = () => props.chests.filter(({ tier }) => tier !== "crown");

    onMount(() => {
        for (const [i, part] of [...page.children].entries()) {
            comeIn(part, 40 + 40 * i, "translateY(14px)", 260);
        }
    });

    return (
        <>
            <PageHead title="Inventory" onBack={props.onBack} />
            <main ref={page} class={`${scroll.page} ${styles.inventory}`}>
                <div class={styles.title}>
                    <h2>Chests</h2>
                    <Show when={pile().length > 1}>
                        <button type="button" onClick={() => props.onOpen(pile())}>
                            Open all {pile().length}
                        </button>
                    </Show>
                </div>
                <Show
                    when={props.chests.length > 0}
                    fallback={
                        <div class={styles.none}>
                            <Rho mood="sleepy" />
                            <p>
                                Nothing to open right now. Harder quests and every tenth level bring chests.
                            </p>
                        </div>
                    }
                >
                    <div class={styles.shelf}>
                        <For each={props.half}>
                            {({ chest, taps, tier }) => (
                                <button
                                    type="button"
                                    data-half
                                    aria-label={`${chestName(tier)}, ${left(taps)}`}
                                    onClick={() => props.onOpen([chest])}
                                >
                                    <ChestArt tier={tier} />
                                    <b>{TIER_NAMES[tier]}</b>
                                    <small>{left(taps)}</small>
                                </button>
                            )}
                        </For>
                        <For each={piles()}>
                            {({ tier, chests }) => (
                                <button
                                    type="button"
                                    aria-label={chestName(tier, chests.length)}
                                    onClick={() => props.onOpen(chests.slice(0, 1))}
                                >
                                    <ChestArt tier={tier} />
                                    <b>{TIER_NAMES[tier]}</b>
                                    <small>{chestCount(chests.length)}</small>
                                </button>
                            )}
                        </For>
                    </div>
                </Show>
            </main>
        </>
    );
}

const left = (taps: number): string => (TAPS - taps === 1 ? "1 tap left" : `${TAPS - taps} taps left`);
