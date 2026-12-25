import { dueOn, type Overview } from "@spidrun/core";
import { createSignal, For, type JSX, Show } from "solid-js";

import { count } from "../../lib/format";
import { AgainIcon, BlanksIcon, EndlessIcon, NextIcon, SearchIcon, ShareIcon } from "../../ui/icons";
import { ShareSheet } from "../share/ShareSheet";
import type { Place } from "./Home";
import styles from "./Practice.module.scss";

interface Door {
    place: Place;
    name: string;
    text: string;
    icon: () => JSX.Element;
}

function reviewDoor({ recall, today }: Overview): Door[] {
    const due = recall.chunks.find((one) => dueOn(one, today.day));

    return recall.chunks.length === 0
        ? []
        : [
              {
                  place: "review",
                  name: "Review",
                  text: due ? `Chunk ${count(due.chunk)} could use it` : "Nothing is due today",
                  icon: AgainIcon,
              },
          ];
}

/** Everything to do with digits that isn't a lesson or a run. */
export function Practice(props: { overview: Overview; onOpen: (place: Place) => void }) {
    const [sharing, setSharing] = createSignal(false);
    const best = () => props.overview.best.ranked;
    const doors = (): readonly Door[] => [
        {
            place: "free",
            name: "Free practice",
            text: "Start at any digit, no lives",
            icon: EndlessIcon,
        },
        ...reviewDoor(props.overview),
        {
            place: "sequence",
            name: "Complete the sequence",
            text: "Type what comes next",
            icon: BlanksIcon,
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
                <For each={doors()}>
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
                <Show when={best() > 0}>
                    <li>
                        <button type="button" onClick={() => setSharing(true)}>
                            <ShareIcon />
                            <span>
                                <b>Challenge a friend</b>
                                <small>Can they beat your {count(best())}?</small>
                            </span>
                            <NextIcon />
                        </button>
                    </li>
                </Show>
            </ul>
            <ShareSheet
                open={sharing()}
                what={{ kind: "run", digits: best(), mode: "ranked", isBest: true }}
                onClose={() => setSharing(false)}
            />
        </section>
    );
}
