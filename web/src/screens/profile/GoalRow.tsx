import { aimOf, MOST_GOAL, type Prefs } from "@spidrun/core";
import { createSignal, Show } from "solid-js";

import { count } from "../../lib/format";
import { Flag } from "../../ui/Flag";
import { NextIcon } from "../../ui/icons";
import { NumberSheet } from "../../ui/NumberSheet";
import { Tile } from "../../ui/Tile";
import styles from "./Profile.module.scss";

interface GoalRowProps {
    prefs: Prefs;
    /** The best ranked run, which counts towards it. */
    best: number;
    onPick: (goal: number) => void;
}

/** How many digits the player wants to recite in one run. */
export function GoalRow(props: GoalRowProps) {
    const [asking, setAsking] = createSignal(false);
    const [planted, setPlanted] = createSignal<number | null>(null);
    const aim = () => aimOf(props.prefs, props.best);

    const says = (typed: number | null): string => {
        if (typed === null) {
            return "Type how many digits you want to recite.";
        }

        if (props.best === 0) {
            return "";
        }

        return typed > props.best
            ? `${count(typed - props.best)} more than your best run`
            : `You've already done ${count(props.best)}`;
    };

    return (
        <>
            <button type="button" aria-label="Change your goal" onClick={() => setAsking(true)}>
                <Tile color="#ff5a6e">
                    <Show when={planted()} keyed fallback={<Flag />}>
                        <Flag planted />
                    </Show>
                </Tile>
                <span class={styles.named}>
                    <b>
                        Goal <span data-stat="goal">{count(aim().at)}</span>
                    </b>
                    <em>{aim().left > 0 ? `${count(aim().left)} to go` : "Reached!"}</em>
                </span>
                <NextIcon />
            </button>
            <NumberSheet
                open={asking()}
                title="Your goal"
                now={aim().at}
                least={1}
                most={MOST_GOAL}
                says={says}
                onPick={(goal) => {
                    props.onPick(goal);
                    setPlanted(goal);
                    setAsking(false);
                }}
                onClose={() => setAsking(false)}
            />
        </>
    );
}
