import { For, type JSX } from "solid-js";

import { EndlessIcon, NextIcon, SearchIcon } from "../../ui/icons";
import type { Place } from "./Home";
import styles from "./Practice.module.scss";

interface Door {
    place: Place;
    name: string;
    text: string;
    icon: () => JSX.Element;
}

/** Everything to do with digits that isn't a lesson or a run. */
export function Practice(props: { onOpen: (place: Place) => void }) {
    const doors: readonly Door[] = [
        {
            place: "free",
            name: "Free practice",
            text: "Start at any digit, no lives",
            icon: EndlessIcon,
        },
        {
            place: "digits",
            name: "Look up digits",
            text: "Read any part of pi",
            icon: SearchIcon,
        },
    ];

    return (
        <section class={styles.practice}>
            <h2>Practice</h2>
            <ul>
                <For each={doors}>
                    {({ place, name, text, icon }) => (
                        <li>
                            <button type="button" onClick={() => props.onOpen(place)}>
                                {icon()}
                                <span>
                                    <b>{name}</b>
                                    <small>{text}</small>
                                </span>
                                <NextIcon />
                            </button>
                        </li>
                    )}
                </For>
            </ul>
        </section>
    );
}
