import { COLORS, type Color } from "@spidrun/core";
import { For } from "solid-js";

import { feedback } from "../../lib/feedback";
import { TickIcon } from "../../ui/icons";
import styles from "./Colors.module.scss";

const NAMES: Record<Color, string> = {
    lime: "Lime",
    mint: "Mint",
    ocean: "Ocean",
    grape: "Grape",
    rose: "Rose",
    ember: "Ember",
};

/** The app's color. The whole app changes at once, so there is nothing to confirm. */
export function Colors(props: { picked: Color; onPick: (color: Color) => void }) {
    let list!: HTMLDivElement;

    const pick = (color: Color): void => {
        props.onPick(color);
        feedback("key");
    };

    const move = (event: KeyboardEvent): void => {
        const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
        const next = step && COLORS.at((COLORS.indexOf(props.picked) + step) % COLORS.length);

        if (next) {
            event.preventDefault();
            pick(next);
            list.querySelector<HTMLElement>(`[data-color="${next}"]`)?.focus();
        }
    };

    return (
        <div
            ref={list}
            class={styles.colors}
            role="radiogroup"
            tabIndex={-1}
            aria-label="App color"
            onKeyDown={move}
        >
            <For each={COLORS}>
                {(color) => (
                    // biome-ignore lint/a11y/useSemanticElements: a radio input can't be the whole swatch that is pressed.
                    <button
                        type="button"
                        role="radio"
                        aria-checked={props.picked === color}
                        tabIndex={props.picked === color ? 0 : -1}
                        data-color={color}
                        onClick={() => pick(color)}
                    >
                        <i>
                            <TickIcon />
                        </i>
                        <b>{NAMES[color]}</b>
                    </button>
                )}
            </For>
        </div>
    );
}
