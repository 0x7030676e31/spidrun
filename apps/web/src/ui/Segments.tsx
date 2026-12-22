import { For } from "solid-js";

import styles from "./Segments.module.scss";

interface SegmentsProps<Id extends string | number> {
    title: string;
    options: readonly Id[];
    picked: Id;
    onPick: (id: Id) => void;
}

/** One of a few short ones, side by side. */
export function Segments<Id extends string | number>(props: SegmentsProps<Id>) {
    let list!: HTMLDivElement;

    const move = (event: KeyboardEvent): void => {
        const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
        const next = step && (props.options.indexOf(props.picked) + step) % props.options.length;
        const id = next === undefined ? undefined : props.options.at(next);

        if (next !== undefined && id !== undefined) {
            event.preventDefault();
            props.onPick(id);
            [...list.querySelectorAll("button")].at(next)?.focus();
        }
    };

    return (
        <section class={styles.segments}>
            <h2>{props.title}</h2>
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
                            aria-checked={props.picked === id}
                            tabIndex={props.picked === id ? 0 : -1}
                            onClick={() => props.onPick(id)}
                        >
                            {id}
                        </button>
                    )}
                </For>
            </div>
        </section>
    );
}
