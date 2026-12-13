import { type BadgeFrame, badgeFor } from "@spidrun/core";
import { For, type JSX, Show } from "solid-js";

interface BadgeProps {
    level: number;
    size: number;
}

/** One colour per band, ten bands to a hundred levels: bronze through gold. */
const BANDS = [
    "#c98a4b",
    "#8cb4c5",
    "#58cc02",
    "#2fc4b2",
    "#4aa3ff",
    "#7b8cff",
    "#a77bff",
    "#e06bd6",
    "#ff5d5d",
    "#ffc21a",
] as const;

/** Silhouettes in a 64-unit box, centred on 32,32. */
const FRAMES: Record<BadgeFrame, string> = {
    circle: "M32 4a28 28 0 1 1 0 56a28 28 0 1 1 0-56z",
    shield: "M32 3 56 11v20c0 15-10 25-24 30C18 56 8 46 8 31V11z",
    hexagon: "M32 3 57 17.5v29L32 61 7 46.5v-29z",
    star: "M32 2l7.6 12.6L54 10l-4.6 14.4L62 32l-12.6 7.6L54 54l-14.4-4.6L32 62l-7.6-12.6L10 54l4.6-14.4L2 32l12.6-7.6L10 10l14.4 4.6z",
    crest: "M32 2 44 10h14v16c0 18-12 30-26 36C18 56 6 44 6 26V10h14z",
};

/** Gem spots on the rim, under the level number. */
const GEM_X = [24, 32, 40] as const;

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
            <Show when={badge().gems === 0}>
                <path d="M28 50h8" stroke={colour()} stroke-width="2" stroke-linecap="round" />
            </Show>
        </svg>
    );
}
