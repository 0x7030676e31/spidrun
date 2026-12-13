import { keypadGrid, type PiDigits, type Profile } from "@spidrun/core";
import { createSignal, For, type JSX, Show } from "solid-js";

import Keypad, { keypadLook } from "../Keypad/Keypad";
import styles from "./KeypadPreview.module.scss";

// The line keeps only the latest digits, so it fits over the smallest keypad.
const SHOWN_DIGITS = 12;

interface KeypadPreviewProps {
    profile: Profile;
    pi: PiDigits | undefined;
}

/** The keypad as the settings draw it, with a line to type pi on and check it. */
export default function KeypadPreview(p: KeypadPreviewProps): JSX.Element {
    const [typed, setTyped] = createSignal<number[]>([]);

    // Digit positions are 1-indexed, so the n-th digit typed is checked against pi's digit n.
    const entries = () =>
        typed()
            .map((digit, i) => ({ digit, wrong: p.pi !== undefined && p.pi.at(i + 1) !== digit }))
            .slice(-SHOWN_DIGITS);

    // Ranked shows delete and confirm only in the runway style, so the preview does too.
    const runway = (): boolean => p.profile.inputStyle === "runway";

    return (
        <div class={styles.preview} data-keypad-preview>
            <div class={styles.line}>
                <p class={styles.digits} data-try aria-live="polite">
                    <span class={styles.lead}>3.</span>
                    <Show
                        when={typed().length > 0}
                        fallback={<span class={styles.placeholder}>Try typing pi</span>}
                    >
                        <For each={entries()}>
                            {(entry) => (
                                <span data-digit data-wrong={entry.wrong ? "" : undefined}>
                                    {entry.digit}
                                </span>
                            )}
                        </For>
                    </Show>
                </p>
                <Show when={typed().length > 0}>
                    <button type="button" class={styles.clear} onClick={() => setTyped([])}>
                        Clear
                    </button>
                </Show>
            </div>
            <Keypad
                grid={keypadGrid(p.profile.keypad, p.profile.zero)}
                look={keypadLook(p.profile)}
                onDigit={(digit) => setTyped((list) => [...list, digit])}
                onBackspace={runway() ? () => setTyped((list) => list.slice(0, -1)) : undefined}
                onSubmit={runway() ? () => setTyped([]) : undefined}
            />
        </div>
    );
}
