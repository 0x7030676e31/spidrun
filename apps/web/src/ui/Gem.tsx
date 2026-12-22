import { gemFor } from "@spidrun/core";
import { createMemo, For } from "solid-js";

import styles from "./Gem.module.scss";
import { ENGRAVING, gemLayers } from "./gemArt";

/** The gem of a level, with its number cut into it. */
export function Gem(props: { level: number }) {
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
        </svg>
    );
}
