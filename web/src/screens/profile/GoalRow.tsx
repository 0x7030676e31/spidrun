import { aimOf, type Overview, type Prefs } from "@spidrun/core";

import { count } from "../../lib/format";
import { Flag } from "../../ui/Flag";
import { NextIcon } from "../../ui/icons";
import { Road } from "../journey/Road";
import styles from "./Profile.module.scss";

interface GoalRowProps {
    overview: Overview;
    prefs: Prefs;
    learned: number;
    onOpen: () => void;
}

/** How many digits the player wants to recite in one run, and where they are on the way there. */
export function GoalRow(props: GoalRowProps) {
    const aim = () => aimOf(props.prefs, props.overview.best.ranked);

    return (
        <button type="button" class={styles.goal} onClick={() => props.onOpen()}>
            <span class={styles.line}>
                <span class={styles.flag}>
                    <Flag />
                </span>
                <span class={styles.named}>
                    <b>
                        Goal <span data-stat="goal">{count(aim().at)}</span>
                    </b>
                    <em>{aim().left > 0 ? `${count(aim().left)} to go` : "Reached!"}</em>
                </span>
                <NextIcon />
            </span>
            <Road
                stops={props.overview.stops}
                goal={aim().at}
                reached={props.prefs.flags}
                learned={props.learned}
                today={props.overview.today.day}
                digits={props.overview.best.ranked}
                mood={aim().left > 0 ? "happy" : "proud"}
            />
        </button>
    );
}
