import { createSignal, createUniqueId, For, type JSX, onCleanup, Show } from "solid-js";

import { useUiFeedback } from "../../lib/uiFeedback";
import styles from "./Select.module.scss";

interface SelectProps<T extends string | number> {
    label: string;
    value: T;
    options: readonly T[];
    /** Readable text for each stored value; the value itself when absent. */
    names?: Partial<Record<T, string>>;
    onChange(value: T): void;
}

// Matches the option height in the stylesheet; used to decide whether the list fits below the button.
const OPTION_PX = 44;
const LIST_MAX_PX = 280;
// Space kept clear at the bottom of the screen, where phones show the fixed tab bar.
const BOTTOM_CLEARANCE_PX = 80;

/** A listbox-pattern dropdown: the button opens a list that takes focus and is driven by the keyboard. */
export default function Select<T extends string | number>(p: SelectProps<T>): JSX.Element {
    const feedback = useUiFeedback();
    const id = createUniqueId();
    const [open, setOpen] = createSignal(false);
    const [active, setActive] = createSignal(0);
    const [above, setAbove] = createSignal(false);
    let root: HTMLDivElement | undefined;
    let button: HTMLButtonElement | undefined;
    let list: HTMLDivElement | undefined;

    const nameOf = (option: T): string => p.names?.[option] ?? String(option);
    const optionId = (i: number): string => `${id}-option-${i}`;

    // Focus stays on the listbox (aria-activedescendant), so the active option has to be scrolled to by hand.
    const activate = (i: number): void => {
        setActive(i);
        document.getElementById(optionId(i))?.scrollIntoView?.({ block: "nearest" });
    };

    const onOutside = (event: PointerEvent): void => {
        if (!(event.target instanceof Node) || root?.contains(event.target) !== true) {
            close(false);
        }
    };

    function show(): void {
        const rect = button?.getBoundingClientRect();
        const height = Math.min(LIST_MAX_PX, p.options.length * OPTION_PX);

        setAbove(
            rect !== undefined &&
                rect.bottom + height + BOTTOM_CLEARANCE_PX > window.innerHeight &&
                rect.top > height,
        );
        setOpen(true);
        list?.focus();
        activate(Math.max(0, p.options.indexOf(p.value)));
        document.addEventListener("pointerdown", onOutside);
    }

    function close(refocus: boolean): void {
        setOpen(false);
        document.removeEventListener("pointerdown", onOutside);

        if (refocus) {
            button?.focus();
        }
    }

    function choose(i: number): void {
        const option = p.options[i];

        close(true);

        if (option !== undefined && option !== p.value) {
            p.onChange(option);
            feedback?.step();
        }
    }

    const onListKey = (event: KeyboardEvent): void => {
        const last = p.options.length - 1;
        const moves: Record<string, () => number> = {
            ArrowDown: () => Math.min(last, active() + 1),
            ArrowUp: () => Math.max(0, active() - 1),
            Home: () => 0,
            End: () => last,
        };
        const move = moves[event.key];

        if (move !== undefined) {
            event.preventDefault();
            activate(move());
        } else if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            choose(active());
        } else if (event.key === "Escape") {
            // Only the list closes, not a dialog around it.
            event.preventDefault();
            event.stopPropagation();
            close(true);
        } else if (event.key === "Tab") {
            close(false);
        }
    };

    const onButtonKey = (event: KeyboardEvent): void => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            show();
        }
    };

    onCleanup(() => document.removeEventListener("pointerdown", onOutside));

    return (
        <div class={styles.select} ref={root}>
            <span class={styles.label} id={`${id}-label`}>
                {p.label}
            </span>
            <button
                ref={button}
                type="button"
                id={`${id}-button`}
                class={styles.button}
                aria-haspopup="listbox"
                aria-expanded={open()}
                aria-labelledby={`${id}-label ${id}-button`}
                onClick={() => (open() ? close(true) : show())}
                onKeyDown={onButtonKey}
            >
                <span>{nameOf(p.value)}</span>
                <svg class={styles.chevron} viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m6 9 6 6 6-6" />
                </svg>
            </button>
            <Show when={open()}>
                <div
                    ref={list}
                    class={styles.list}
                    data-above={above() ? "" : undefined}
                    role="listbox"
                    tabIndex={-1}
                    aria-labelledby={`${id}-label`}
                    aria-activedescendant={optionId(active())}
                    onKeyDown={onListKey}
                >
                    <For each={p.options}>
                        {(option, i) => (
                            // biome-ignore lint/a11y/useKeyWithClickEvents: the listbox handles the keyboard for its options.
                            <div
                                id={optionId(i())}
                                tabIndex={-1}
                                class={styles.option}
                                role="option"
                                aria-selected={option === p.value}
                                data-active={active() === i() ? "" : undefined}
                                onPointerMove={() => setActive(i())}
                                onClick={() => choose(i())}
                            >
                                {nameOf(option)}
                            </div>
                        )}
                    </For>
                </div>
            </Show>
        </div>
    );
}
