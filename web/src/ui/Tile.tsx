import type { JSX } from "solid-js";

import styles from "./Tile.module.scss";

/** What a row is about, in a color of its own. */
export function Tile(props: { color: string; children: JSX.Element }) {
    return (
        <span class={styles.tile} style={{ "--tile": props.color }} aria-hidden="true">
            {props.children}
        </span>
    );
}
