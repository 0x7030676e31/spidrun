import {
    type Activity,
    aimOf,
    digitsLearned,
    MOST_GOAL,
    nextGoal,
    nextUp,
    type Overview,
    type Plans,
    type Prefs,
    setGoal,
} from "@spidrun/core";
import { createSignal, onMount, Show } from "solid-js";

import { count } from "../../lib/format";
import { comeIn } from "../../lib/motion";
import { nextStep } from "../../lib/words";
import { Button } from "../../ui/Button";
import { PageHead } from "../profile/PageHead";
import styles from "./GoalPage.module.scss";
import { GoalSheet } from "./GoalSheet";
import { Road } from "./Road";
import { knownWords } from "./words";

interface GoalPageProps {
    overview: Overview;
    plans: Plans;
    prefs: Prefs;
    onPrefer: (change: Partial<Prefs>) => void;
    /** To where a ranked run is started. */
    onRun: () => void;
    onStart: (activity: Activity) => void;
    onBack: () => void;
}

/** The way to the player's goal: every day they went further, what they know of the rest, and what takes them on. */
export function GoalPage(props: GoalPageProps) {
    let road!: HTMLDivElement;
    let words!: HTMLDivElement;
    let foot!: HTMLDivElement;
    const [asking, setAsking] = createSignal(false);
    const [planted, setPlanted] = createSignal<number | null>(null);
    const best = () => props.overview.best.ranked;
    const learned = () => digitsLearned(props.overview.learning, props.plans);
    const aim = () => aimOf(props.prefs, best());
    const isThere = () => aim().left === 0;
    const isAtEnd = () => best() >= MOST_GOAL;
    /** Everything they know was in the best run, so only a lesson leads on. */
    const isSpent = () => best() > 0 && learned() <= best();

    const text = (): string => {
        if (isAtEnd()) {
            return "There are no more digits to go for.";
        }

        if (isThere()) {
            return "Your flag stays. Where to next?";
        }

        return (
            knownWords(best(), learned(), aim().at) ||
            (isSpent() ? "You've recited everything you learned." : "Your first ranked run sets you off.")
        );
    };

    const pick = (goal: number): void => {
        props.onPrefer(setGoal(props.prefs, goal, best()));
        setPlanted(goal);
        setAsking(false);
    };

    onMount(() => {
        for (const [i, part] of [road, words, foot].entries()) {
            comeIn(part, 60 + 50 * i, "translateY(14px)", 260);
        }
    });

    return (
        <main class={styles.page}>
            <PageHead title="Your goal" onBack={props.onBack} />
            <div class={styles.middle}>
                <div ref={road} class={styles.road}>
                    <Road
                        stops={props.overview.stops}
                        goal={aim().at}
                        reached={props.prefs.flags}
                        learned={learned()}
                        today={props.overview.today.day}
                        digits={best()}
                        mood={isThere() ? "proud" : "happy"}
                        planted={planted()}
                        large
                        looksBack
                    />
                </div>
                <div ref={words} class={styles.words}>
                    <h1>{isThere() ? `You reached ${count(aim().at)}!` : `${count(aim().left)} to go`}</h1>
                    <p>{text()}</p>
                </div>
            </div>
            <div ref={foot} class={styles.foot}>
                <Show
                    when={isThere()}
                    fallback={
                        <>
                            <Show
                                when={isSpent()}
                                fallback={
                                    <Button kind="main" onClick={() => props.onRun()}>
                                        Start a ranked run
                                    </Button>
                                }
                            >
                                <Button
                                    kind="main"
                                    onClick={() =>
                                        props.onStart(
                                            nextStep(
                                                nextUp(props.overview.learning, props.plans),
                                                props.plans,
                                            ).activity,
                                        )
                                    }
                                >
                                    Learn more digits
                                </Button>
                            </Show>
                            <Button kind="quiet" onClick={() => setAsking(true)}>
                                Change your goal
                            </Button>
                        </>
                    }
                >
                    <Show when={!isAtEnd()}>
                        <Button kind="main" onClick={() => pick(nextGoal(best(), MOST_GOAL))}>
                            Next goal: {count(nextGoal(best(), MOST_GOAL))}
                        </Button>
                        <Button kind="quiet" onClick={() => setAsking(true)}>
                            Pick another
                        </Button>
                    </Show>
                </Show>
            </div>
            <GoalSheet
                open={asking()}
                goal={aim().at}
                best={best()}
                onPick={pick}
                onClose={() => setAsking(false)}
            />
        </main>
    );
}
