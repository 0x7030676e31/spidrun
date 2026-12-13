import type { LookId } from "@spidrun/core";
import { type JSX, Match, Switch } from "solid-js";

interface CharacterProps {
    size: number;
    /** What the figure wears; bought with decimals. */
    look?: LookId | null;
}

/** The player's figure, drawn in a 64-unit box. Looks sit on top of it as their own layers. */
export default function Character(p: CharacterProps): JSX.Element {
    return (
        <svg
            width={p.size}
            height={p.size}
            viewBox="0 0 64 64"
            aria-hidden="true"
            data-character
            data-look={p.look ?? undefined}
            style={{ display: "block", overflow: "visible" }}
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
            <Switch>
                <Match when={p.look === "cap"}>
                    <path d="M12 20q0-14 20-14t20 14z" fill="var(--behind)" />
                    <path
                        d="M44 19q10 0 14 3"
                        fill="none"
                        stroke="var(--behind)"
                        stroke-width="4"
                        stroke-linecap="round"
                    />
                </Match>
                <Match when={p.look === "headphones"}>
                    <path d="M8 34V28a24 22 0 0 1 48 0v6" fill="none" stroke="var(--text)" stroke-width="4" />
                    <rect x="3" y="28" width="9" height="15" rx="4" fill="var(--text)" />
                    <rect x="52" y="28" width="9" height="15" rx="4" fill="var(--text)" />
                </Match>
                <Match when={p.look === "glasses"}>
                    <circle cx="25" cy="32" r="7" fill="none" stroke="var(--text)" stroke-width="2.5" />
                    <circle cx="39" cy="32" r="7" fill="none" stroke="var(--text)" stroke-width="2.5" />
                    <path
                        d="M32 32h0M10 30l8 1M54 30l-8 1"
                        stroke="var(--text)"
                        stroke-width="2.5"
                        stroke-linecap="round"
                    />
                </Match>
                <Match when={p.look === "crown"}>
                    <path
                        d="M18 14 16 2l9 7 7-8 7 8 9-7-2 12z"
                        fill="var(--gold)"
                        stroke="var(--gold-ink)"
                        stroke-width="1.5"
                        stroke-linejoin="round"
                    />
                </Match>
            </Switch>
        </svg>
    );
}
