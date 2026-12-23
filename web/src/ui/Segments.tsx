import { For, Show } from "solid-js";

import { arrowTo } from "./arrows";
import styles from "./Segments.module.scss";

interface SegmentsProps<Id extends string | number> {
    title: string;
    /** The title is only for screen readers. */
    bare?: boolean;
    /** `plain` has no frame, for a second choice that belongs to another. */
    kind?: "plain";
    options: readonly Id[];
    /** What to write on one, when it isn't the option itself. */
    name?: (id: Id) => string;
    /** The whole name, when what is written is short for it. */
    says?: (id: Id) => string;
    picked: Id;
    onPick: (id: Id) => void;
}

/** One of a few short ones, side by side. */
export function Segments<Id extends string | number>(props: SegmentsProps<Id>) {
    let list!: HTMLDivElement;

    const move = (event: KeyboardEvent): void => {
        const next = arrowTo(event, props.options.indexOf(props.picked), props.options.length);
        const id = props.options[next ?? -1];

        if (next !== null && id !== undefined) {
            props.onPick(id);
            list.querySelectorAll("button")[next]?.focus();
        }
    };

    return (
        <section class={styles.segments} data-bare={props.bare || undefined} data-kind={props.kind}>
            <Show when={!props.bare}>
                <h2>{props.title}</h2>
            </Show>
            <div
                ref={list}
                role="radiogroup"
                tabIndex={-1}
                aria-label={props.title}
                onKeyDown={move}
                style={{ "--count": props.options.length, "--at": props.options.indexOf(props.picked) }}
            >
                <i aria-hidden="true" />
                <For each={props.options}>
                    {(id) => (
                        // biome-ignore lint/a11y/useSemanticElements: a radio input can't be the whole face that is pressed.
                        <button
                            type="button"
                            role="radio"
                            aria-label={props.says?.(id)}
                            aria-checked={props.picked === id}
                            tabIndex={props.picked === id ? 0 : -1}
                            onClick={() => props.onPick(id)}
                        >
                            {props.name?.(id) ?? id}
                        </button>
                    )}
                </For>
            </div>
        </section>
    );
}
