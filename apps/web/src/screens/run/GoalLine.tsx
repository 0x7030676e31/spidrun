import { CHUNK, chunkOf, type Session } from "@spidrun/core";
import { Match, Switch } from "solid-js";

import { count } from "../../lib/format";
import styles from "./GoalLine.module.scss";

/** How far it is to the player's goal or, while showing what they know, to the end of the hundred. */
export function GoalLine(props: { session: Session; aim: number | undefined }) {
    const reached = () => props.session.reached;
    const typed = () => reached() - props.session.from + 1;
    const aim = () => props.aim ?? (Math.floor(reached() / CHUNK) + 1) * CHUNK;
    const left = () => aim() - reached();
    const share = () =>
        props.aim === undefined
            ? (typed() % CHUNK) / CHUNK
            : Math.min(1, typed() / (aim() - props.session.from + 1));
    const look = () =>
        props.aim === undefined ? "known" : left() > 0 ? "ahead" : left() === 0 ? "full" : "past";

    return (
        <div class={styles.goal} data-look={look()}>
            <div>
                <i style={{ transform: `scaleX(${share()})` }} />
            </div>
            <p>
                <Switch>
                    <Match when={look() === "known"}>
                        <b>{left()}</b> to go for chunk {count(chunkOf(reached() + 1))}
                    </Match>
                    <Match when={look() === "ahead"}>
                        <b>{count(left())}</b> to go
                    </Match>
                    <Match when={look() === "full"}>
                        <b>Goal reached</b>
                    </Match>
                    <Match when={look() === "past"}>
                        <b>{count(-left())}</b> past the goal
                    </Match>
                </Switch>
            </p>
        </div>
    );
}
