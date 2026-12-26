import { MOST_GOAL, nextGoal } from "@spidrun/core";
import { createMemo, createSignal } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn } from "../../lib/motion";
import { Actions } from "../result/Actions";
import type { ResultProps } from "../result/endings";
import { onResultKeys } from "../result/keys";
import styles from "./Goal.module.scss";
import type { Seen } from "./journeyMap";
import { tripTo } from "./lands";
import { RoadMap } from "./RoadMap";
import { passedWords, wordsOf } from "./words";

interface WalkPageProps extends ResultProps {
    from: number;
    to: number;
    goal: number;
    /** Goals reached before this one. */
    reached: readonly number[];
    onGoal: (goal: number) => void;
}

/** After a new best: Rho walks on from the old one. Once he is at the flag, the next goal can be set. */
export function WalkPage(props: WalkPageProps) {
    let title!: HTMLHeadingElement;
    let hurry = (): void => {};
    const { from, to, goal: first, reached } = props;
    const next = nextGoal(to, MOST_GOAL);
    const [there, setThere] = createSignal(false);
    const [goal, setGoal] = createSignal(first);
    const trip = createMemo(() => tripTo(goal(), goal() === first ? reached : [...reached, first]));
    const [seen, setSeen] = createSignal<Seen>({ trip: trip(), digits: from });
    /** On the road that shows, so that the buttons change while nothing can be seen. */
    const isReached = () => to >= seen().trip.goal;
    const words = () => wordsOf(seen(), to);
    const passed = () => passedWords(trip().stops.filter((stop) => stop > from && stop <= to));
    /** Once he is there on the first road, what he got past. */
    const line = () => (there() && goal() === first && !isReached() && passed()) || words()[0];

    const goOn = (): void => {
        props.onGoal(next);
        setThere(false);
        setGoal(next);
    };

    const arrive = (): void => {
        const before = line();
        setThere(true);
        feedback("score");

        if (line() !== before) {
            comeIn(title);
        }
    };

    /** A tap anywhere hurries him, but not the one that sends him on to the next goal. */
    const press = ({ target }: MouseEvent): void => {
        if (!(target as Element).closest("button")) {
            hurry();
        }
    };

    onResultKeys(
        there,
        () => hurry(),
        () => props.onDone(),
    );

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Enter, Space and Escape hurry it too, through onKey.
        <main class={styles.page} data-alone onClick={press}>
            <div class={styles.map}>
                <RoadMap
                    trip={trip()}
                    best={to}
                    before={from}
                    onSeen={setSeen}
                    onThere={arrive}
                    onSetOff={(faster) => {
                        hurry = faster;
                    }}
                />
            </div>
            <div class={styles.panel}>
                <h1 ref={title}>{line()}</h1>
                <p>{words()[1]}</p>
                <Actions
                    {...props}
                    actions={
                        isReached() && to < MOST_GOAL
                            ? [{ label: `Next goal: ${count(next)}`, does: goOn }, { label: "Not now" }]
                            : props.actions
                    }
                    ready={there()}
                />
            </div>
        </main>
    );
}
