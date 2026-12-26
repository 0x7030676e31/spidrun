import { itemOf, type Slot } from "@spidrun/core";
import { For } from "solid-js";

import { count } from "../../lib/format";
import { boostMinutes, boostName, ITEM_NAMES, TIER_NAMES } from "../../lib/rewardWords";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon } from "../../ui/icons";
import { BoostArt, FreezeArt } from "../../ui/rewardArt";
import { RewardArt } from "../wardrobe/WearArt";
import styles from "./LootTiles.module.scss";
import type { Loot } from "./loot";

export function LootArt(props: { loot: Loot }) {
    const { loot } = props;

    switch (loot.kind) {
        case "coins":
            return <CoinIcon />;
        case "chest":
            return <ChestArt tier={loot.tier} />;
        case "freeze":
            return <FreezeArt />;
        case "boost":
            return <BoostArt boost={loot.boost} />;
        case "wear":
            return <RewardArt item={loot.item} />;
    }
}

export function lootName(loot: Loot): string {
    switch (loot.kind) {
        case "coins":
            return `+${count(loot.coins)}`;
        case "chest":
            return `${TIER_NAMES[loot.tier]} chest`;
        case "freeze":
            return "Streak freeze";
        case "boost":
            return boostName(loot.boost);
        case "wear":
            return ITEM_NAMES[loot.item];
    }
}

/** What isn't worn by Rho. */
const USE: Partial<Record<Slot, string>> = {
    keys: "to type on",
    shape: "to type on",
    digits: "to type with",
    path: "for the path",
    share: "to share",
};

function noteOf(loot: Loot, freezes: number): string {
    switch (loot.kind) {
        case "coins":
            return "decimals";
        case "chest":
            return loot.many > 1 ? `${count(loot.many)} of them` : "to open";
        case "freeze":
            return loot.many > 1 ? `${count(loot.many)} of them` : `you have ${count(freezes)}`;
        case "boost":
            return `${loot.many > 1 ? `${count(loot.many)} × ` : ""}${boostMinutes(loot.boost)} min`;
        case "wear":
            return USE[itemOf(loot.item).slot] ?? "to wear";
    }
}

/** What the player has after the reward at `i`: two freezes from one chest are the first and the second. */
export function freezesAt(all: readonly Loot[], i: number, inTheEnd: number): number {
    return all.slice(i + 1).reduce((left, loot) => left - (loot.kind === "freeze" ? loot.many : 0), inTheEnd);
}

/** Rewards, each the same size: a picture, a name and one small line. */
export function LootTiles(props: { loot: readonly Loot[]; freezes: number }) {
    return (
        <ul class={styles.loot}>
            <For each={props.loot}>
                {(loot, i) => (
                    <li>
                        <span class={styles.art} data-art>
                            <LootArt loot={loot} />
                        </span>
                        <b>{lootName(loot)}</b>
                        <small>{noteOf(loot, freezesAt(props.loot, i(), props.freezes))}</small>
                    </li>
                )}
            </For>
        </ul>
    );
}
