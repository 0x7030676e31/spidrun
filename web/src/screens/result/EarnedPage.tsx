import { type ItemId, itemOf, type Worn } from "@spidrun/core";
import { For, Match, Show, Switch, useContext } from "solid-js";

import { ITEM_NAMES, reachedWords } from "../../lib/rewardWords";
import { Rho, Wearing } from "../../ui/Rho";
import { KeysArt, ON_RHO, WearArt } from "../wardrobe/WearArt";
import styles from "./EarnedPage.module.scss";
import type { ResultProps } from "./endings";
import { Page } from "./Page";

/** Things to wear that no coins buy, right after what earned them. */
export function EarnedPage(props: ResultProps & { items: readonly ItemId[] }) {
    const { items } = props;
    const [only] = items;
    const from = only && itemOf(only).from;
    const isOne = items.length === 1;
    const isMany = items.length > 3;

    return (
        <Page
            {...props}
            plain
            words={{
                title: isOne ? "Something to wear!" : `${items.length} things to wear!`,
                text:
                    isOne && only && from
                        ? `${ITEM_NAMES[only]}, for ${reachedWords(from)}.`
                        : "They're in your wardrobe.",
                actions: props.actions,
            }}
            art={
                <div
                    class={styles.things}
                    style={{ "--columns": isMany ? Math.ceil(items.length / 2) : items.length }}
                    data-alone={isOne || undefined}
                    data-many={isMany || undefined}
                >
                    <For each={items}>
                        {(id) => (
                            <div>
                                <span class={styles.art}>
                                    <Thing item={id} />
                                </span>
                                <Show when={!isOne && !isMany}>
                                    <b>{ITEM_NAMES[id]}</b>
                                </Show>
                            </div>
                        )}
                    </For>
                </div>
            }
        />
    );
}

/** On Rho with the rest of what he has on, or on a keypad as the player has it. */
function Thing(props: { item: ItemId }) {
    const wearing = useContext(Wearing);
    const { slot } = itemOf(props.item);
    const worn = (): Worn => ({ ...wearing(), [slot]: props.item });

    return (
        <Switch fallback={<WearArt item={props.item} />}>
            <Match when={ON_RHO.has(slot)}>
                <Rho mood="proud" worn={worn()} />
            </Match>
            <Match when={slot === "keys" || slot === "shape"}>
                <KeysArt item={worn().keys} shape={worn().shape} rows={2} />
            </Match>
        </Switch>
    );
}
