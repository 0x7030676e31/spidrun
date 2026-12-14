import { type BadgeChange, badgeFor } from "@spidrun/core";
import { createMemo, For, type JSX } from "solid-js";

import styles from "./Badge.module.scss";
import { ENGRAVING, paintBadge } from "./badgeArt";

interface BadgeProps {
    level: number;
    size: number;
    celebrate?: BadgeChange | null;
}

export default function Badge(p: BadgeProps): JSX.Element {
    const badge = createMemo(() => badgeFor(p.level));
    const layers = createMemo(() => paintBadge(badge()));
    const textSize = () => Math.min(ENGRAVING.maxSize, ENGRAVING.width / String(p.level).length);

    return (
        <svg
            class={styles.gem}
            width={p.size}
            height={p.size}
            viewBox="0 0 64 64"
            role="img"
            aria-label={`Level ${p.level} badge`}
            data-badge
            data-cut={badge().cut}
            data-band={badge().band}
            data-badge-up={p.celebrate ?? undefined}
        >
            <For each={layers()}>{(layer) => <path d={layer.path} fill={layer.color} />}</For>
            <g class={styles.engraving} font-size={String(textSize())}>
                <text x="32" y={String(31 + ENGRAVING.depth)} fill={ENGRAVING.lip} data-engraving-edge>
                    {p.level}
                </text>
                <text x="32" y="31" fill={ENGRAVING.ink} data-engraved-level>
                    {p.level}
                </text>
            </g>
            <g class={styles.glints}>
                <path d="M56 2l1.5 4.5L62 8l-4.5 1.5L56 14l-1.5-4.5L50 8l4.5-1.5z" />
                <path d="M6 48l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" />
            </g>
        </svg>
    );
}
