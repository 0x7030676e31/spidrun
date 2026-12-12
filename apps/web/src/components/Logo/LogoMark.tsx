import type { JSX } from "solid-js";

/** The app icon drawn in the current palette: a π on a pressable tile. */
export default function LogoMark(p: { size: number }): JSX.Element {
    return (
        <svg width={p.size} height={p.size} viewBox="0 0 512 512" aria-hidden="true">
            <rect x="40" y="56" width="432" height="424" rx="112" fill="var(--go-edge)" />
            <rect x="40" y="32" width="432" height="424" rx="112" fill="var(--go)" />
            <g
                fill="none"
                stroke="var(--go-ink)"
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="58"
            >
                <path d="M140 170 Q160 150 200 150 H372" />
                <path d="M214 156 Q214 280 176 352" />
                <path d="M310 156 V322 Q310 352 344 352" />
            </g>
        </svg>
    );
}
