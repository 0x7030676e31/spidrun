import { aimOf, type Overview, type Prefs } from "@spidrun/core";
import { createMemo, Show } from "solid-js";

import { count } from "../../lib/format";
import { sameTrip, tripTo } from "../journey/lands";
import { RoadPicture } from "../journey/RoadPicture";
import styles from "./GoalCard.module.scss";

/** The player's goal next to the tabs of a wide window: the end of the road and how far it still is. */
export function GoalCard(props: { overview: Overview; prefs: Prefs; onOpen: () => void }) {
    const best = () => props.overview.best.ranked;
    const aim = () => aimOf(props.prefs, best());
    const trip = createMemo(() => tripTo(aim().at, props.prefs.flags), undefined, { equals: sameTrip });
    const next = () => trip().stops.find((stop) => stop > best());

    return (
        <button type="button" class={styles.goal} onClick={() => props.onOpen()}>
            <RoadPicture trip={trip()} best={best()} view="card" />
            <span>
                <b>Goal {count(aim().at)}</b>
                <em>{aim().left > 0 ? `${count(aim().left)} to go` : "Reached!"}</em>
                <Show when={next()}>{(stop) => <small>Checkpoint at {count(stop())}</small>}</Show>
            </span>
        </button>
    );
}
