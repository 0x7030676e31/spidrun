import { itemOf } from "@spidrun/core";
import { For } from "solid-js";

import { count } from "../../lib/format";
import { boostMinutes, boostName, ITEM_NAMES, TIER_NAMES } from "../../lib/rewardWords";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon } from "../../ui/icons";
import { BoostArt, FreezeArt } from "../../ui/rewardArt";
import { WearArt } from "../wardrobe/WearArt";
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
            return <WearArt item={loot.item} />;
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
            return itemOf(loot.item).slot === "keys" ? "to type on" : "to wear";
    }
}

/** Rewards, each the same size: a picture, a name and one small line. */
export function LootTiles(props: { loot: readonly Loot[]; freezes: number }) {
    return (
        <ul class={styles.loot}>
            <For each={props.loot}>
                {(loot) => (
                    <li>
                        <span class={styles.art} data-art>
                            <LootArt loot={loot} />
                        </span>
                        <b>{lootName(loot)}</b>
                        <small>{noteOf(loot, props.freezes)}</small>
                    </li>
                )}
            </For>
        </ul>
    );
}
