import { For, Show } from "solid-js";

import { comeIn } from "../lib/motion";
import { whenChanged } from "../lib/whenChanged";
import styles from "./Choices.module.scss";

export interface Choice<Id extends string> {
    id: Id;
    name: string;
    /** What it stands for now, at the right. */
    value?: string;
    /** The value has to be picked first. */
    asks?: boolean;
    /** Can't be picked right now. */
    off?: boolean;
}

interface ChoicesProps<Id extends string> {
    /** Over the rows; `label` instead where something else says it already. */
    title?: string;
    label?: string;
    choices: readonly Choice<Id>[];
    picked: Id;
    /** Also for what is picked already, so its value can be changed. */
    onPick: (id: Id) => void;
}

/** One of a few, a row for each. */
export function Choices<Id extends string>(props: ChoicesProps<Id>) {
    let list!: HTMLDivElement;

    const move = (event: KeyboardEvent): void => {
        const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
        const rows = [...list.querySelectorAll<HTMLButtonElement>("button:enabled")];
        const at = rows.indexOf(document.activeElement as HTMLButtonElement);

        if (step && at >= 0) {
            event.preventDefault();
            rows.at((at + step) % rows.length)?.focus();
        }
    };

    return (
        <section class={styles.choices}>
            <Show when={props.title}>
                <h2>{props.title}</h2>
            </Show>
            <div
                ref={list}
                role="radiogroup"
                tabIndex={-1}
                aria-label={props.title ?? props.label}
                onKeyDown={move}
            >
                <For each={props.choices.map(({ id }) => id)}>
                    {(id) => (
                        <Row
                            choice={props.choices.find((choice) => choice.id === id)}
                            picked={props.picked === id}
                            onPick={() => props.onPick(id)}
                        />
                    )}
                </For>
            </div>
        </section>
    );
}

function Row(props: { choice: Choice<string> | undefined; picked: boolean; onPick: () => void }) {
    let value!: HTMLElement;
    const text = () => (props.choice?.asks ? "Choose" : props.choice?.value);

    whenChanged(text, () => comeIn(value, 0, "translateY(6px)", 220));

    return (
        // biome-ignore lint/a11y/useSemanticElements: a radio input can't be a whole row that also opens a sheet.
        <button
            type="button"
            role="radio"
            aria-checked={props.picked}
            disabled={props.choice?.off}
            onClick={() => props.onPick()}
        >
            <i aria-hidden="true" />
            <b>{props.choice?.name}</b>
            <em ref={value} data-asks={props.choice?.asks || undefined}>
                {text()}
            </em>
        </button>
    );
}
