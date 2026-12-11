import type { Grid, KeypadHand, KeypadSize } from "@spidrun/core";
import { type Accessor, createSignal, For, type JSX, onCleanup, onMount, Show } from "solid-js";

import styles from "./Keypad.module.scss";

interface KeypadProps {
    grid: Grid;
    onDigit(digit: number): void;
    onBackspace?(): void;
    onSubmit?(): void;
    disabled?: boolean;
    size?: KeypadSize;
    hand?: KeypadHand;
}

interface KeyProps {
    label: string;
    text: string;
    disabled: boolean;
    onPress(): void;
}

function Key(p: KeyProps): JSX.Element {
    const [pressed, setPressed] = createSignal(false);
    const release = (): void => {
        setPressed(false);
    };

    const onPointerDown = (event: PointerEvent): void => {
        if (event.pointerType === "mouse" && event.button !== 0) {
            return;
        }

        event.preventDefault();

        if (p.disabled) {
            return;
        }

        setPressed(true);
        p.onPress();
    };

    return (
        <button
            type="button"
            class={styles.key}
            aria-label={p.label}
            disabled={p.disabled}
            data-pressed={pressed() ? "" : undefined}
            onPointerDown={onPointerDown}
            onPointerUp={release}
            onPointerCancel={release}
            onPointerLeave={release}
        >
            {p.text}
        </button>
    );
}

export default function Keypad(p: KeypadProps): JSX.Element {
    const disabled = (): boolean => p.disabled === true;

    return (
        <div class={styles.keypad} data-size={p.size ?? "m"} data-hand={p.hand ?? "center"}>
            <For each={p.grid}>
                {(row, r) => (
                    <For each={row}>
                        {(digit, c) => (
                            <>
                                <Show when={digit !== null}>
                                    <Key
                                        label={String(digit)}
                                        text={String(digit)}
                                        disabled={disabled()}
                                        onPress={() => p.onDigit(digit as number)}
                                    />
                                </Show>
                                <Show when={digit === null && r() === 3 && c() === 0 && p.onBackspace}>
                                    <Key
                                        label="Backspace"
                                        text="⌫"
                                        disabled={disabled()}
                                        onPress={() => p.onBackspace?.()}
                                    />
                                </Show>
                                <Show when={digit === null && r() === 3 && c() === 2 && p.onSubmit}>
                                    <Key
                                        label="Submit"
                                        text="✓"
                                        disabled={disabled()}
                                        onPress={() => p.onSubmit?.()}
                                    />
                                </Show>
                                <Show
                                    when={
                                        digit === null &&
                                        r() === 3 &&
                                        ((c() === 0 && !p.onBackspace) || (c() === 2 && !p.onSubmit))
                                    }
                                >
                                    <span />
                                </Show>
                            </>
                        )}
                    </For>
                )}
            </For>
        </div>
    );
}

interface KeyboardHandlers {
    digit(digit: number): void;
    backspace?(): void;
    submit?(): void;
    quit?(): void;
}

function isTextTarget(target: EventTarget | null): boolean {
    return (
        target instanceof HTMLElement &&
        (target.isContentEditable || ["INPUT", "TEXTAREA"].includes(target.tagName))
    );
}

export function useKeyboardInput(handlers: KeyboardHandlers, enabled: Accessor<boolean>): void {
    const onKeyDown = (event: KeyboardEvent): void => {
        if (
            !enabled() ||
            event.repeat ||
            event.ctrlKey ||
            event.metaKey ||
            event.altKey ||
            isTextTarget(event.target)
        ) {
            return;
        }

        if (/^[0-9]$/.test(event.key)) {
            handlers.digit(Number(event.key));
        } else if (event.key === "Backspace") {
            handlers.backspace?.();
        } else if (event.key === "Enter") {
            handlers.submit?.();
        } else if (event.key === "Escape") {
            handlers.quit?.();
        }
    };

    onMount(() => window.addEventListener("keydown", onKeyDown));
    onCleanup(() => window.removeEventListener("keydown", onKeyDown));
}
