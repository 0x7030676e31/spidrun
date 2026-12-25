import { FIRST_WORN, type ItemId, type MedalId, type Tier } from "@spidrun/core";
import { For, Show } from "solid-js";

import { count } from "../../lib/format";
import { MEDAL_NAMES } from "../../lib/medalLook";
import { chestName, TIER_NAMES } from "../../lib/rewardWords";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon } from "../../ui/icons";
import { Medal } from "../../ui/Medal";
import { Rho } from "../../ui/Rho";
import { FreezeArt } from "../../ui/rewardArt";
import styles from "./Gifts.module.scss";

interface GiftsProps {
    ref?: (el: HTMLDivElement) => void;
    coins: number;
    chests: readonly Tier[];
    freezes?: number;
    band?: ItemId | null;
    medal?: MedalId;
}

/** What a level or a long streak brings. The things themselves stand next to each other on the page. */
export function Gifts(props: GiftsProps) {
    const tiers = () => [...new Set(props.chests)];
    const things = () =>
        [props.band, props.medal, props.freezes, props.coins].filter(Boolean).length + tiers().length;
    /** With many next to each other there is only room for a short name. Its picture says that it is a chest. */
    const nameOf = (tier: Tier): string => {
        const many = props.chests.filter((one) => one === tier).length;

        return things() > 3 ? `${many > 1 ? `${many} ` : ""}${TIER_NAMES[tier]}` : chestName(tier, many);
    };

    return (
        <div ref={props.ref} class={styles.gifts} data-many={things() > 3 ? things() : undefined}>
            <Show when={props.band}>
                {(band) => (
                    <div>
                        <Rho mood="proud" worn={{ ...FIRST_WORN, band: band() }} />
                        <b>Headband</b>
                    </div>
                )}
            </Show>
            <Show when={props.medal}>
                {(medal) => (
                    <div>
                        <Medal medal={medal()} />
                        <b>{MEDAL_NAMES[medal()]} medal</b>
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
            <For each={tiers()}>
                {(tier) => (
                    <div>
                        <ChestArt tier={tier} />
                        <b>{nameOf(tier)}</b>
                    </div>
                )}
            </For>
        </div>
    );
}
