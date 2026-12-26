import { digitsLearned, MOST_GOAL, nextGoal, type Plans } from "@spidrun/core";
import { createMemo, createSignal } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn } from "../../lib/motion";
import { Actions } from "../result/Actions";
import type { ResultProps } from "../result/endings";
import { onResultKeys } from "../result/keys";
import { GoalPath } from "./GoalPath";
import { stepsTo } from "./steps";
import styles from "./WalkPage.module.scss";
import { knownWords } from "./words";

interface WalkPageProps extends ResultProps {
    from: number;
    to: number;
    goal: number;
    /** Goals reached before this one. */
    reached: readonly number[];
    plans: Plans;
    onGoal: (goal: number) => void;
}

/** After a new best: Rho goes on from the old one. Once he is at the flag, the next goal can be set. */
export function WalkPage(props: WalkPageProps) {
    let words!: HTMLDivElement;
    let hurry = (): void => {};
    const { from, to, goal: first, reached } = props;
    const { stops, learning, today } = props.outcome.after;
    const learned = digitsLearned(learning, props.plans);
    const next = nextGoal(to, MOST_GOAL);
    const [there, setThere] = createSignal(false);
    const [goal, setGoal] = createSignal(first);
    const isReached = () => to >= goal();
    const steps = createMemo(() =>
        stepsTo({ stops, goal: goal(), reached: goal() === first ? reached : [...reached, first] }),
    );

    const goOn = (): void => {
        props.onGoal(next);
        setGoal(next);
        comeIn(words);
    };

    const arrive = (): void => {
        setThere(true);
        feedback("score");
        comeIn(words, 60);
    };

    onResultKeys(
        there,
        () => hurry(),
        () => props.onDone(),
    );

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Enter, Space and Escape hurry it too, through onKey.
        <main class={styles.page} onClick={() => hurry()}>
            <div class={styles.middle}>
                <div class={styles.way}>
                    <GoalPath
                        steps={steps()}
                        best={to}
                        before={from}
                        learned={learned}
                        today={today.day}
                        isStill
                        onThere={arrive}
                        onSetOff={(finish) => {
                            hurry = finish;
                        }}
                    />
                </div>
                <div ref={words} class={styles.words} data-there={there() || undefined}>
                    <h1>{isReached() ? "You reached your goal!" : `${count(goal() - to)} to your goal`}</h1>
                    <p>{isReached() ? "Your flag stays." : knownWords(to, learned, goal())}</p>
                </div>
            </div>
            <Actions
                {...props}
                actions={
                    isReached() && to < MOST_GOAL
                        ? [{ label: `Next goal: ${count(next)}`, does: goOn }, { label: "Not now" }]
                        : props.actions
                }
                ready={there()}
            />
        </main>
    );
}
