import { aimOf, MOST_GOAL, type Prefs } from "@spidrun/core";
import { createSignal, Show } from "solid-js";

import { count } from "../../lib/format";
import { Bar } from "../../ui/Bar";
import { Flag } from "../../ui/Flag";
import { NumberSheet } from "../../ui/NumberSheet";
import page from "../home/Page.module.scss";
import styles from "./GoalCard.module.scss";

interface GoalCardProps {
    prefs: Prefs;
    /** The best ranked run, which counts towards it. */
    best: number;
    onPick: (goal: number) => void;
}

/** How many digits the player wants to recite in one run. */
export function GoalCard(props: GoalCardProps) {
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
        <section>
            <header class={page.title}>
                <h2>Your goal</h2>
                <button type="button" aria-label="Change your goal" onClick={() => setAsking(true)}>
                    Change
                </button>
            </header>
            <div class={styles.card}>
                <p class={styles.digits}>
                    <b data-stat="goal">{count(aim().at)}</b> {aim().at === 1 ? "digit" : "digits"}
                </p>
                <div class={styles.pole}>
                    <Show when={planted()} keyed fallback={<Flag />}>
                        <Flag planted />
                    </Show>
                </div>
                <div class={styles.way}>
                    <Bar share={aim().share} size="tall" />
                    <p>
                        <Show when={props.best > 0} fallback="Your best ranked run counts towards it">
                            <Show when={aim().left > 0} fallback={<b>Reached!</b>}>
                                <b>{count(aim().left)}</b> more than your best run
                            </Show>
                        </Show>
                    </p>
                </div>
            </div>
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
        </section>
    );
}
