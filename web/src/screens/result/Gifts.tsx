import { FIRST_WORN, type ItemId, type Tier } from "@spidrun/core";
import { Show } from "solid-js";

import { count } from "../../lib/format";
import { chestName } from "../../lib/rewardWords";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon } from "../../ui/icons";
import { Rho } from "../../ui/Rho";
import { FreezeArt } from "../../ui/rewardArt";
import styles from "./Gifts.module.scss";

interface GiftsProps {
    ref?: (el: HTMLDivElement) => void;
    coins: number;
    /** All of one kind. */
    chests: readonly Tier[];
    freezes?: number;
    band?: ItemId | null;
    /** Each with its words beside it, in one low line. */
    line?: boolean;
}

/** What a level or a long streak brings. The things themselves stand next to each other on the page. */
export function Gifts(props: GiftsProps) {
    return (
        <div ref={props.ref} class={styles.gifts} data-line={props.line || undefined}>
            <Show when={props.band}>
                {(band) => (
                    <div>
                        <Rho mood="proud" worn={{ ...FIRST_WORN, band: band() }} />
                        <b>Headband</b>
                    </div>
                )}
            </Show>
            <Show when={props.freezes}>
                <div>
                    <FreezeArt />
                    <b>Freeze</b>
                </div>
            </Show>
            <Show when={props.coins > 0}>
                <div>
                    <CoinIcon />
                    <b>+{count(props.coins)}</b>
                </div>
            </Show>
            <Show when={props.chests[0]}>
                {(tier) => (
                    <div>
                        <ChestArt tier={tier()} />
                        <b>{chestName(tier(), props.chests.length)}</b>
                    </div>
                )}
            </Show>
        </div>
    );
}
