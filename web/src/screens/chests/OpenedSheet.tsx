import { TIERS, tierAfter } from "@spidrun/core";
import { For, onMount, Show } from "solid-js";

import type { Opened, Reply } from "../../account/account";
import { count } from "../../lib/format";
import { linger } from "../../lib/linger";
import { comeIn } from "../../lib/motion";
import { chestCount, TIER_NAMES } from "../../lib/rewardWords";
import { Button } from "../../ui/Button";
import { ChestArt } from "../../ui/chestArt";
import { Sheet } from "../../ui/Sheet";
import { LootArt, LootTiles, lootName } from "./LootTiles";
import { lootIn, pooled } from "./loot";
import styles from "./OpenedSheet.module.scss";

interface OpenedSheetProps {
    result: { opened: Opened[]; reply: Reply } | null;
    freezes: number;
    onClose: () => void;
}

/** What it comes to first, then as many rows as are seen. */
function arrive(all: HTMLDivElement): void {
    onMount(() => {
        const tiles = all.querySelectorAll(`:scope > ul:first-child > li`);
        const rows = [...all.querySelectorAll(`.${styles.each} > li`)].slice(0, 9);

        for (const [i, tile] of tiles.entries()) {
            comeIn(tile, 140 + 70 * i, "scale(0.6)", 300);
        }

        for (const [i, row] of rows.entries()) {
            comeIn(row, 220 + 70 * tiles.length + 45 * i, "translateY(12px)", 260);
        }
    });
}

/** Several chests at once, without a show: what it comes to, then what was in each. */
export function OpenedSheet(props: OpenedSheetProps) {
    const held = linger(() => props.result, 170);
    const rows = () =>
        (held.shown()?.opened ?? [])
            .map(({ chest, roll }) => ({
                was: chest.tier,
                tier: tierAfter(chest.tier, roll),
                loot: lootIn(roll),
            }))
            .sort((a, b) => TIERS.indexOf(b.tier) - TIERS.indexOf(a.tier) || b.loot.length - a.loot.length);
    const isShort = () => held.shown()?.reply === "away";

    return (
        <Sheet
            open={props.result !== null}
            title={rows().length > 0 ? `${chestCount(rows().length)} opened` : "Nothing was opened"}
            onClose={props.onClose}
        >
            <div ref={arrive} class={styles.opened}>
                <Show when={rows().length > 0}>
                    <LootTiles loot={pooled(rows().flatMap(({ loot }) => loot))} freezes={props.freezes} />
                    <ul class={styles.each}>
                        <For each={rows()}>
                            {({ was, tier, loot }) => (
                                <li>
                                    <ChestArt tier={tier} />
                                    <span>
                                        <b>{TIER_NAMES[tier]}</b>
                                        <Show when={was !== tier}>
                                            <small>was {TIER_NAMES[was]}</small>
                                        </Show>
                                    </span>
                                    <span class={styles.got}>
                                        <For each={loot}>
                                            {(one) => (
                                                <span>
                                                    <LootArt loot={one} />
                                                    {one.kind === "coins" ? count(one.coins) : lootName(one)}
                                                </span>
                                            )}
                                        </For>
                                    </span>
                                </li>
                            )}
                        </For>
                    </ul>
                </Show>
                <Show when={isShort() || rows().length === 0}>
                    <p role="alert">
                        {isShort()
                            ? `No connection${rows().length > 0 ? " for the rest" : ""}. They wait in your inventory.`
                            : "They were opened on another device."}
                    </p>
                </Show>
            </div>
            <Button kind="main" onClick={() => props.onClose()}>
                Continue
            </Button>
        </Sheet>
    );
}
