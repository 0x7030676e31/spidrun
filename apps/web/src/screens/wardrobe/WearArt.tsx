import { FIRST_WORN, type ItemId, itemOf } from "@spidrun/core";
import { For, Show } from "solid-js";

import { Rho } from "../../ui/Rho";
import { keyColors } from "../../ui/wearArt";
import styles from "./WearArt.module.scss";

/** A few keys in the color of a keypad. How large they are follows from the width of what is around them. */
export function KeysArt(props: { item: ItemId | null; rows: 2 | 3 }) {
    return (
        <span class={styles.keys} style={keyColors(props.item)} aria-hidden="true">
            <For each={Array.from({ length: props.rows * 3 }, (_, i) => i + 1)}>
                {(digit) => <i>{digit}</i>}
            </For>
        </span>
    );
}

/** One thing to wear: on Rho, with nothing else on, or as a small keypad. */
export function WearArt(props: { item: ItemId }) {
    const slot = () => itemOf(props.item).slot;

    return (
        <Show
            when={slot() === "keys"}
            fallback={<Rho mood="happy" worn={{ ...FIRST_WORN, [slot()]: props.item }} />}
        >
            <KeysArt item={props.item} rows={2} />
        </Show>
    );
}
