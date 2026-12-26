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
import { createMemo, createSignal, onMount, Show } from "solid-js";

import { count } from "../../lib/format";
import { comeIn } from "../../lib/motion";
import { nextStep } from "../../lib/words";
import { BackBar } from "../../ui/BackBar";
import { Button } from "../../ui/Button";
import styles from "./Goal.module.scss";
import { GoalSheet } from "./GoalSheet";
import type { Seen } from "./journeyMap";
import { sameTrip, tripTo } from "./lands";
import { RoadMap } from "./RoadMap";
import { wordsOf } from "./words";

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

/** The road to the player's goal, and what takes them on. */
export function GoalPage(props: GoalPageProps) {
    let panel!: HTMLDivElement;
    const [asking, setAsking] = createSignal(false);
    const best = () => props.overview.best.ranked;
    const learned = () => digitsLearned(props.overview.learning, props.plans);
    const goal = () => aimOf(props.prefs, best()).at;
    const isAtEnd = () => best() >= MOST_GOAL;
    /** Everything they know was in the best run, so only a lesson leads on. */
    const isSpent = () => best() > 0 && learned() <= best();
    const trip = createMemo(() => tripTo(goal(), props.prefs.flags), undefined, { equals: sameTrip });
    const next = () => nextGoal(best(), MOST_GOAL);
    const [seen, setSeen] = createSignal<Seen>({ trip: trip(), digits: best() });
    const [isAway, setAway] = createSignal(false);
    const isThere = () => seen().digits >= seen().trip.goal;
    const words = () => wordsOf(seen(), best());

    const pick = (to: number): void => {
        props.onPrefer(setGoal(props.prefs, to, best()));
        setAsking(false);
    };

    const learn = (): void =>
        props.onStart(nextStep(nextUp(props.overview.learning, props.plans), props.plans).activity);

    onMount(() => comeIn(panel, 60, "translateY(14px)", 260));

    return (
        <main class={styles.page}>
            <div class={styles.map}>
                <RoadMap
                    trip={trip()}
                    best={best()}
                    onSeen={setSeen}
                    onLeave={() => setAway(true)}
                    onThere={() => setAway(false)}
                />
                <div class={styles.head} data-away={isAway() || undefined}>
                    <BackBar title="Your goal" onBack={props.onBack}>
                        <Show when={!isAtEnd()}>
                            <button
                                type="button"
                                data-words
                                aria-label="Change your goal"
                                onClick={() => setAsking(true)}
                            >
                                Change
                            </button>
                        </Show>
                    </BackBar>
                    <p>{seen().trip.land.name}</p>
                </div>
            </div>
            <div ref={panel} class={styles.panel}>
                <h2>{words()[0]}</h2>
                <p>{words()[1]}</p>
                <Show when={!isAtEnd()}>
                    <Show
                        when={isThere()}
                        fallback={
                            <Button kind="main" onClick={() => (isSpent() ? learn() : props.onRun())}>
                                {isSpent() ? "Learn more digits" : "Start a ranked run"}
                            </Button>
                        }
                    >
                        <Button kind="main" onClick={() => pick(next())}>
                            Next goal: {count(next())}
                        </Button>
                    </Show>
                </Show>
            </div>
            <GoalSheet
                open={asking()}
                goal={goal()}
                best={best()}
                onPick={pick}
                onClose={() => setAsking(false)}
            />
        </main>
    );
}
