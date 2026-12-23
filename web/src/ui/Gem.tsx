import { gemFor } from "@spidrun/core";
import { createMemo, For, Show } from "solid-js";

import styles from "./Gem.module.scss";
import { ENGRAVING, gemLayers } from "./gemArt";

/** The gem of a level, with its number cut into it. An earned one can glint now and then. */
export function Gem(props: { level: number; glints?: boolean }) {
    const layers = createMemo(() => gemLayers(gemFor(props.level)));
    const size = () => Math.min(ENGRAVING.maxSize, ENGRAVING.width / String(props.level).length);

    return (
        <svg class={styles.gem} viewBox="0 0 64 64" aria-hidden="true">
            <For each={layers()}>{({ path, color }) => <path d={path} fill={color} />}</For>
            <g font-size={String(size())}>
                <text x="32" y={31 + ENGRAVING.depth} fill={ENGRAVING.lip}>
                    {props.level}
                </text>
                <text x="32" y="31" fill={ENGRAVING.ink}>
                    {props.level}
                </text>
            </g>
            <Show when={props.glints}>
                <g class={styles.glints}>
                    <path d="M56 2l1.5 4.5L62 8l-4.5 1.5L56 14l-1.5-4.5L50 8l4.5-1.5z" />
                    <path d="M6 48l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" />
                </g>
            </Show>
        </svg>
    );
}
