import styles from "./Keypad.module.scss";

const KEYS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

/** `down` is the key held on a real keyboard, drawn as pressed here too. */
export function Keypad(props: { down: number | null; onDigit: (digit: number) => void }) {
    return (
        <div class={styles.keys}>
            {KEYS.map((digit) => (
                <button
                    type="button"
                    data-digit={digit}
                    data-down={props.down === digit || undefined}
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
        </div>
    );
}
