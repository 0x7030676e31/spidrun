import { For, onMount } from "solid-js";

import { isCalm } from "../lib/motion";
import { whenChanged } from "../lib/whenChanged";
import { arrowTo } from "./arrows";
import styles from "./Tabs.module.scss";

interface TabsProps<Id extends string> {
    /** For screen readers. */
    title: string;
    options: readonly Id[];
    name: (id: Id) => string;
    picked: Id;
    onPick: (id: Id) => void;
}

/** One of too many to fit side by side: a row that scrolls, with the picked one in view. */
export function Tabs<Id extends string>(props: TabsProps<Id>) {
    let row!: HTMLDivElement;

    /** With some of its neighbors, so it can be seen that there are more. */
    const show = (behavior: ScrollBehavior): void => {
        const tab = row.children[props.options.indexOf(props.picked)];

        if (tab instanceof HTMLElement) {
            row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior });
        }
    };

    const move = (event: KeyboardEvent): void => {
        const next = arrowTo(event, props.options.indexOf(props.picked), props.options.length);
        const id = props.options[next ?? -1];

        if (next !== null && id !== undefined) {
            props.onPick(id);
            row.querySelectorAll("button")[next]?.focus({ preventScroll: true });
        }
    };

    onMount(() => show("instant"));
    whenChanged(
        () => props.picked,
        () => show(isCalm() ? "instant" : "smooth"),
    );

    return (
        <div
            ref={row}
            class={styles.tabs}
            role="radiogroup"
            tabIndex={-1}
            aria-label={props.title}
            onKeyDown={move}
        >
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
                        {props.name(id)}
                    </button>
                )}
            </For>
        </div>
    );
}
