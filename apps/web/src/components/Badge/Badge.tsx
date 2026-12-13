import { badgeFor } from "@spidrun/core";
import { For, type JSX } from "solid-js";

import { BANDS, FRAMES, GEM_X } from "./badgeArt";

interface BadgeProps {
    level: number;
    size: number;
}

/** The rank badge for a level: frame, colour band, gems and rings, drawn as layers. */
export default function Badge(p: BadgeProps): JSX.Element {
    const badge = () => badgeFor(p.level);
    const colour = () => BANDS[badge().band] ?? BANDS[0];

    return (
        <svg
            width={p.size}
            height={p.size}
            viewBox="0 0 64 64"
            role="img"
            aria-label={`Rank badge for level ${p.level}`}
            data-badge
            data-frame={badge().frame}
            data-band={badge().band}
            style={{ display: "block", overflow: "visible" }}
        >
            <For each={Array.from({ length: badge().rings }, (_, i) => i)}>
                {(i) => (
                    <circle
                        cx="32"
                        cy="32"
                        r={32 + 3 * (i + 1)}
                        fill="none"
                        stroke={colour()}
                        stroke-width="1.5"
                    />
                )}
            </For>
            <path d={FRAMES[badge().frame]} fill="var(--edge)" transform="translate(0 3)" />
            <path d={FRAMES[badge().frame]} fill={colour()} />
            <path
                d={FRAMES[badge().frame]}
                fill="var(--surface)"
                transform="translate(32 32) scale(0.72) translate(-32 -32)"
            />
            <text
                x="32"
                y="40"
                text-anchor="middle"
                fill="var(--text)"
                font-family="var(--font-digits)"
                font-size={p.level >= 100 ? "18" : "24"}
                font-weight="800"
            >
                {p.level}
            </text>
            <For each={GEM_X.slice(0, badge().gems)}>
                {(x) => <path d={`M${x} 47l3 3-3 3-3-3z`} fill={colour()} />}
            </For>
        </svg>
    );
}
