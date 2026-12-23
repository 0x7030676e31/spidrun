import { createSignal, Index } from "solid-js";

import { count } from "../lib/format";
import { EASE_OUT, isCalm } from "../lib/motion";
import { DeleteIcon } from "./icons";
import styles from "./NumberSheet.module.scss";
import { onKey } from "./onKey";
import { Sheet } from "./Sheet";

interface NumberSheetProps {
    title: string;
    /** Shown until something is typed. */
    now: number;
    least: number;
    most: number;
    /** The line under the number; null while nothing is typed. */
    says: (typed: number | null) => string;
    onPick: (picked: number) => void;
    onClose: () => void;
}

/** Asks for a number on a keypad of its own, like everything else that is typed here. */
export function NumberSheet(props: NumberSheetProps & { open: boolean }) {
    return (
        <Sheet open={props.open} title={props.title} cross onClose={props.onClose}>
            <Entry {...props} />
        </Sheet>
    );
}

function Entry(props: NumberSheetProps & { open: boolean }) {
    let shown!: HTMLOutputElement;
    let number!: HTMLElement;
    const [text, setText] = createSignal("");
    const [isOver, setOver] = createSignal(false);
    const value = () => (text() === "" ? null : Number(text()));
    const isReady = () => (value() ?? -1) >= props.least;
    const hint = () => (isOver() ? `${count(props.most)} is the most you can pick` : props.says(value()));

    const change = (next: string): void => {
        const grew = next.length > text().length;
        const wasTyped = text() !== "";
        const before = number.offsetWidth;

        setOver(false);
        setText(next);

        if (isCalm() || next === "") {
            return;
        }

        // The number stays centered, so it glides to its new middle while the digit comes in.
        if (wasTyped) {
            number.animate(
                [{ transform: `translateX(${(number.offsetWidth - before) / 2}px)` }, { transform: "none" }],
                { duration: 180, easing: EASE_OUT },
            );
        }

        if (grew) {
            number.lastElementChild?.animate(
                [
                    { opacity: 0, transform: "translateY(10px) scale(0.9)" },
                    { opacity: 1, transform: "none" },
                ],
                { duration: 180, easing: EASE_OUT },
            );
        }
    };

    const type = (digit: number): void => {
        const next = String(Number(text() + digit));

        if (Number(next) <= props.most) {
            change(next);
            return;
        }

        setOver(true);

        if (!isCalm()) {
            shown.animate(
                [0, -7, 6, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
                { duration: 240 },
            );
        }
    };

    const set = (): void => {
        const picked = value();

        if (picked !== null && isReady()) {
            props.onPick(picked);
        }
    };

    onKey((event) => {
        // One on its way out leaves the keys to what comes after it.
        if (!props.open || event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }

        if (/^\d$/.test(event.key)) {
            event.preventDefault();
            type(Number(event.key));
        } else if (event.key === "Backspace") {
            event.preventDefault();
            change(text().slice(0, -1));
        } else if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) {
            event.preventDefault();
            set();
        }
    });

    return (
        <div class={styles.entry}>
            {/* The first focus is here, so Enter sets the number instead of pressing the first button. */}
            <div>
                <output ref={shown} class={styles.number} tabIndex={-1} autofocus>
                    <b ref={number} data-hint={text() === "" || undefined}>
                        <Index each={[...count(value() ?? props.now)]}>{(sign) => <u>{sign()}</u>}</Index>
                    </b>
                    <i aria-hidden="true" />
                </output>
                <p class={styles.hint}>{hint()}</p>
            </div>
            <div class={styles.keys}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
                    <button type="button" onClick={() => type(digit)}>
                        {digit}
                    </button>
                ))}
                <button type="button" aria-label="Delete" onClick={() => change(text().slice(0, -1))}>
                    <DeleteIcon />
                </button>
                <button type="button" onClick={() => type(0)}>
                    0
                </button>
                <button type="button" class={styles.set} disabled={!isReady()} onClick={set}>
                    Set
                </button>
            </div>
        </div>
    );
}
