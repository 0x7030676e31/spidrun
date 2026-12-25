import { For } from "solid-js";

import { PARTY_INKS } from "../lib/piDay";

/** An even number leaves room for the tip of the hat. */
const FLAGS = 10;

/** For Pi Day: a string of flags along the top of something, about a seventh as high as it is wide. */
export function Bunting(props: { class?: string }) {
    const flags = Array.from({ length: FLAGS }, (_, i) => {
        const k = (i + 0.5) / FLAGS;
        // The string hangs from both corners.
        const sag = (x: number): number => 4 + 64 * x * (1 - x);

        return { x: 360 * k, y: sag(k), turn: (Math.atan((64 * (1 - 2 * k)) / 360) * 180) / Math.PI, i };
    });

    return (
        <svg class={props.class} viewBox="0 0 360 50" aria-hidden="true">
            <path d="M0 4Q180 36 360 4" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="2" />
            <For each={flags}>
                {({ x, y, turn, i }) => (
                    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)})`}>
                        <path
                            d="M-12 0H12L1.6 21Q0 23.6 -1.6 21Z"
                            fill={PARTY_INKS[i % PARTY_INKS.length]}
                            style={{ "animation-delay": `${80 + 35 * i}ms` }}
                        />
                    </g>
                )}
            </For>
        </svg>
    );
}
