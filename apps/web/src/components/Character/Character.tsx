import type { JSX } from "solid-js";

interface CharacterProps {
    size: number;
}

/** Placeholder until characters that follow and grow with the player exist. Drawn in a 64-unit box. */
export default function Character(p: CharacterProps): JSX.Element {
    return (
        <svg
            width={p.size}
            height={p.size}
            viewBox="0 0 64 64"
            aria-hidden="true"
            data-character
            style={{ display: "block" }}
        >
            <path
                d="M20 9h24M26 9v8M38 9v8"
                fill="none"
                stroke="var(--go-edge)"
                stroke-width="4"
                stroke-linecap="round"
            />
            <rect x="10" y="17" width="44" height="40" rx="18" fill="var(--go-edge)" />
            <rect x="10" y="15" width="44" height="38" rx="18" fill="var(--go)" />
            <circle cx="25" cy="32" r="4" fill="var(--go-ink)" />
            <circle cx="39" cy="32" r="4" fill="var(--go-ink)" />
            <circle cx="26.5" cy="30.5" r="1.3" fill="var(--go)" />
            <circle cx="40.5" cy="30.5" r="1.3" fill="var(--go)" />
            <path
                d="M27 41q5 4 10 0"
                fill="none"
                stroke="var(--go-ink)"
                stroke-width="3"
                stroke-linecap="round"
            />
        </svg>
    );
}
