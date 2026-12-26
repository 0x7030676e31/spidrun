import { aimOf, MOST_GOAL, type Prefs } from "@spidrun/core";
import { createSignal, Show } from "solid-js";

import { count } from "../../lib/format";
import { Bar } from "../../ui/Bar";
import { Flag } from "../../ui/Flag";
import { NextIcon } from "../../ui/icons";
import { NumberSheet } from "../../ui/NumberSheet";
import styles from "./Profile.module.scss";

interface GoalRowProps {
    prefs: Prefs;
    /** The best ranked run, which counts towards it. */
    best: number;
    onPick: (goal: number) => void;
}

/** How many digits the player wants to recite in one run, and how much of that they have done. */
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
            <button
                type="button"
                class={styles.level}
                aria-label="Change your goal"
                onClick={() => setAsking(true)}
            >
                <span class={styles.flag}>
                    <Show when={planted()} keyed fallback={<Flag />}>
                        <Flag planted />
                    </Show>
                </span>
                <span class={styles.far}>
                    <b>
                        Goal <span data-stat="goal">{count(aim().at)}</span>
                    </b>
                    <em>{aim().left > 0 ? `${count(aim().left)} to go` : "Reached!"}</em>
                    <Bar share={aim().share} />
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
