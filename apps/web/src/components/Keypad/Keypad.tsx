import type { Grid, KeypadHand, KeypadSize } from "@spidrun/core";
import { type Accessor, createSignal, For, type JSX, onCleanup, onMount, Show } from "solid-js";

import Icon from "../Icon/Icon";
import styles from "./Keypad.module.scss";

interface KeypadProps {
    grid: Grid;
    onDigit(digit: number): void;
    onBackspace?(): void;
    onSubmit?(): void;
    disabled?: boolean;
    size?: KeypadSize;
    hand?: KeypadHand;
    /** Backspace and Submit move to a fourth column, two rows tall each. */
    wideKeys?: boolean;
}

interface KeyProps {
    label: string;
    children: JSX.Element;
    disabled: boolean;
    action?: "backspace" | "submit";
    /** CSS grid placement; action keys are placed by the stylesheet instead. */
    row?: number;
    col?: number;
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
            style={p.row === undefined ? undefined : { "grid-row": p.row, "grid-column": p.col }}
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
    const wide = (): boolean =>
        p.wideKeys === true && (p.onBackspace !== undefined || p.onSubmit !== undefined);

    return (
        <div
            class={styles.keypad}
            data-size={p.size ?? "m"}
            data-hand={p.hand ?? "center"}
            data-wide={wide() ? "" : undefined}
        >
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
                    onPress={() => p.onBackspace?.()}
                >
                    <Icon name="backspace" size={28} stroke={2.25} />
                </Key>
            </Show>
            <Show when={p.onSubmit}>
                <Key label="Submit" action="submit" disabled={disabled()} onPress={() => p.onSubmit?.()}>
                    <Icon name="check" size={30} stroke={3} />
                </Key>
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
