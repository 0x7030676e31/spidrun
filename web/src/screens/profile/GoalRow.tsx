import { aimOf, type Overview, type Prefs } from "@spidrun/core";
import { createMemo, Show } from "solid-js";

import { count } from "../../lib/format";
import { sameTrip, tripTo } from "../journey/lands";
import { RoadPicture } from "../journey/RoadPicture";
import styles from "./Profile.module.scss";

interface GoalRowProps {
    overview: Overview;
    prefs: Prefs;
    onOpen: () => void;
}

/** How many digits the player wants to recite in one run, and the end of the road there. */
export function GoalRow(props: GoalRowProps) {
    const best = () => props.overview.best.ranked;
    const aim = () => aimOf(props.prefs, best());
    const trip = createMemo(() => tripTo(aim().at, props.prefs.flags), undefined, { equals: sameTrip });
    const next = () => trip().stops.find((stop) => stop > best());

    return (
        <button type="button" class={styles.goal} onClick={() => props.onOpen()}>
            <RoadPicture trip={trip()} best={best()} />
            <span>
                <b>
                    Goal <span data-stat="goal">{count(aim().at)}</span>
                </b>
                <em>{aim().left > 0 ? `${count(aim().left)} to go` : "Reached!"}</em>
                <Show when={next()}>{(stop) => <small>Checkpoint at {count(stop())}</small>}</Show>
            </span>
        </button>
    );
}
