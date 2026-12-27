import { aimOf, type Overview, type Prefs } from "@spidrun/core";
import { createMemo, Show } from "solid-js";

import { count } from "../../lib/format";
import styles from "./GoalCard.module.scss";
import { sameTrip, tripTo } from "./lands";
import { RoadPicture } from "./RoadPicture";

interface GoalCardProps {
    overview: Overview;
    prefs: Prefs;
    /** Only the very end of the road, and one line under it. */
    low?: boolean;
    onOpen: () => void;
}

/** How many digits the player wants to recite in one run: the end of the road there and how far it still is. */
export function GoalCard(props: GoalCardProps) {
    const best = () => props.overview.best.ranked;
    const aim = () => aimOf(props.prefs, best());
    const trip = createMemo(() => tripTo(aim().at, props.prefs.flags), undefined, { equals: sameTrip });
    const next = () => trip().stops.find((stop) => stop > best());

    return (
        <button type="button" class={styles.goal} onClick={() => props.onOpen()}>
            <RoadPicture trip={trip()} best={best()} view={props.low ? "low" : "card"} />
            <span>
                <b>
                    Goal <span data-stat="goal">{count(aim().at)}</span>
                </b>
                <em>{aim().left > 0 ? `${count(aim().left)} to go` : "Reached!"}</em>
                <Show when={!props.low && next()}>
                    {(stop) => <small>Checkpoint at {count(stop())}</small>}
                </Show>
            </span>
        </button>
    );
}
