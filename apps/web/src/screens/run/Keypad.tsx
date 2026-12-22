import { createEffect, on, Show } from "solid-js";

import { isCalm } from "../../lib/motion";
import { Guide, type GuideProps, useWalk } from "./Guide";
import styles from "./Keypad.module.scss";

const KEYS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

interface KeypadProps {
    /** The key held on a real keyboard, drawn as pressed here too. */
    down: number | null;
    onDigit: (digit: number) => void;
    /** Shows the way through a group on the keys. */
    guide?: GuideProps | null;
    /** The wrong key just pressed. */
    wrong?: number | null;
}

export function Keypad(props: KeypadProps) {
    let keys!: HTMLDivElement;
    const guide = () => props.guide ?? null;
    const at = useWalk(guide);
    const isWhole = () => Boolean(guide()?.whole) && at() === 0;
    const next = () => guide()?.digits.charAt(at()) || null;
    const isOnWay = (digit: number) => isWhole() && Boolean(guide()?.digits.includes(String(digit)));

    createEffect(
        on(
            () => props.wrong,
            (wrong) => {
                if (typeof wrong === "number" && guide() && !isCalm()) {
                    keys.querySelector("svg")?.animate(
                        [0, -7, 6, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
                        { duration: 220 },
                    );
                }
            },
        ),
    );

    return (
        <div ref={keys} class={styles.keys} data-guided={guide() ? "" : undefined}>
            {KEYS.map((digit) => (
                <button
                    type="button"
                    data-digit={digit}
                    data-down={props.down === digit || undefined}
                    data-next={next() === String(digit) || undefined}
                    data-way={isOnWay(digit) || undefined}
                    // At the touch, not at the lift: fast typing overlaps keys.
                    onPointerDown={(event) => {
                        if (event.button === 0) {
                            event.preventDefault();
                            props.onDigit(digit);
                        }
                    }}
                    // A screen reader or Enter clicks without a pointer, which counts no taps.
                    onClick={(event) => event.detail === 0 && props.onDigit(digit)}
                    onContextMenu={(event) => event.preventDefault()}
                >
                    {digit}
                </button>
            ))}
            <Show when={guide()?.digits} keyed>
                {(digits) => <Guide digits={digits} at={at()} whole={isWhole()} />}
            </Show>
        </div>
    );
}
