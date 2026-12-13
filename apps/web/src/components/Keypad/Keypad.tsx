import type { Grid, KeypadHand, KeypadSize } from "@spidrun/core";
import { type Accessor, createSignal, For, type JSX, onCleanup, onMount, Show } from "solid-js";

import Icon from "../Icon/Icon";
import styles from "./Keypad.module.scss";

// Every grid from core leaves the bottom row's outer slots empty for these keys.
const BOTTOM_ROW = 4;

interface KeypadProps {
    grid: Grid;
    onDigit(digit: number): void;
    onBackspace?(): void;
    onSubmit?(): void;
    disabled?: boolean;
    size?: KeypadSize;
    hand?: KeypadHand;
    /** Drawn over the keys without taking input, e.g. a pattern to follow. */
    overlay?: JSX.Element;
}

interface KeyProps {
    label: string;
    children: JSX.Element;
    disabled: boolean;
    action?: "backspace" | "submit";
    /** CSS grid placement, 1-based. */
    row: number;
    col: number;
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

    // Pointer input already fired on pointerdown; a click with detail 0 comes from Enter, Space or assistive tech.
    const onClick = (event: MouseEvent): void => {
        if (event.detail === 0 && !p.disabled) {
            p.onPress();
        }
    };

    return (
        <button
            type="button"
            class={styles.key}
            aria-label={p.label}
            disabled={p.disabled}
            data-action={p.action}
            data-pressed={pressed() ? "" : undefined}
            style={{ "grid-row": p.row, "grid-column": p.col }}
            onPointerDown={onPointerDown}
            onPointerUp={release}
            onPointerCancel={release}
            onPointerLeave={release}
            onClick={onClick}
        >
            {p.children}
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
                            <Show when={digit !== null}>
                                <Key
                                    label={String(digit)}
                                    disabled={disabled()}
                                    row={r() + 1}
                                    col={c() + 1}
                                    onPress={() => p.onDigit(digit as number)}
                                >
                                    {String(digit)}
                                </Key>
                            </Show>
                        )}
                    </For>
                )}
            </For>
            <Show when={p.onBackspace}>
                <Key
                    label="Backspace"
                    action="backspace"
                    disabled={disabled()}
                    row={BOTTOM_ROW}
                    col={1}
                    onPress={() => p.onBackspace?.()}
                >
                    <Icon name="backspace" size={28} stroke={2.25} />
                </Key>
            </Show>
            <Show when={p.onSubmit}>
                <Key
                    label="Submit"
                    action="submit"
                    disabled={disabled()}
                    row={BOTTOM_ROW}
                    col={3}
                    onPress={() => p.onSubmit?.()}
                >
                    <Icon name="check" size={30} stroke={3} />
                </Key>
            </Show>
            <Show when={p.overlay}>
                <div class={styles.overlay}>{p.overlay}</div>
            </Show>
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
            event.defaultPrevented ||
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
        } else if (event.key === "Escape" && handlers.quit !== undefined) {
            event.preventDefault();
            handlers.quit();
        }
    };

    onMount(() => window.addEventListener("keydown", onKeyDown));
    onCleanup(() => window.removeEventListener("keydown", onKeyDown));
}
