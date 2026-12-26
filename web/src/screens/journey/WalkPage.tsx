import { digitsLearned, MOST_GOAL, nextGoal, type Plans } from "@spidrun/core";
import { createSignal, onCleanup, onMount } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn } from "../../lib/motion";
import { part, play, smooth } from "../../lib/timeline";
import { Actions } from "../result/Actions";
import type { ResultProps } from "../result/endings";
import { onResultKeys } from "../result/keys";
import { Road } from "./Road";
import styles from "./WalkPage.module.scss";
import { knownWords } from "./words";

/** When Rho sets off, and how long he walks. In ms. */
const [WAIT, WALK] = [650, 1900];

interface WalkPageProps extends ResultProps {
    from: number;
    to: number;
    goal: number;
    /** Goals reached before this one. */
    reached: readonly number[];
    plans: Plans;
    onGoal: (goal: number) => void;
}

/** After a new best: Rho walks on from the old one. Once he gets to the flag, it is planted and the next one can be set. */
export function WalkPage(props: WalkPageProps) {
    let words!: HTMLDivElement;
    let hurry = (): void => {};
    const { from, to, goal: first, reached } = props;
    const { stops, learning, today } = props.outcome.after;
    const learned = digitsLearned(learning, props.plans);
    const next = nextGoal(to, MOST_GOAL);
    const [digits, setDigits] = createSignal(from);
    const [there, setThere] = createSignal(false);
    const [goal, setGoal] = createSignal(first);
    const isReached = () => to >= goal();

    const goOn = (): void => {
        props.onGoal(next);
        setGoal(next);
        comeIn(words);
    };

    onMount(() => {
        const show = play(
            WAIT + WALK,
            (ms) => setDigits(from + (to - from) * smooth(part(ms, WAIT, WALK))),
            () => {
                setThere(true);
                feedback("score");
                comeIn(words, 60);
            },
        );
        hurry = show.finish;
        onCleanup(show.stop);
    });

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
                    <Road
                        stops={stops}
                        goal={goal()}
                        reached={goal() === first ? reached : [...reached, first]}
                        learned={learned}
                        today={today.day}
                        digits={digits()}
                        mood={there() ? (isReached() ? "cheer" : "happy") : "running"}
                        planted={there() && (isReached() || goal() !== first) ? goal() : null}
                        large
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
