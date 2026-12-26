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
import { createMemo, createSignal, onCleanup, onMount, Show } from "solid-js";

import { count } from "../../lib/format";
import { comeIn } from "../../lib/motion";
import { part, play, smooth } from "../../lib/timeline";
import { nextStep } from "../../lib/words";
import { Button } from "../../ui/Button";
import { PageHead } from "../profile/PageHead";
import { climbOf } from "./climb";
import styles from "./GoalPage.module.scss";
import { GoalSheet } from "./GoalSheet";
import { Road } from "./Road";

/** The page opens with Rho so many stops further down, and he comes up from there. When and how long, in ms. */
const [BELOW, WAIT, WALK] = [1.2, 360, 900];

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

/** The way to the player's goal, climbed from the bottom, and what takes them on. */
export function GoalPage(props: GoalPageProps) {
    let foot!: HTMLDivElement;
    const [asking, setAsking] = createSignal(false);
    /** From 0 to 1, while the page opens. */
    const [come, setCome] = createSignal(0);
    const best = () => props.overview.best.ranked;
    const learned = () => digitsLearned(props.overview.learning, props.plans);
    const aim = () => aimOf(props.prefs, best());
    const isThere = () => aim().left === 0;
    const isAtEnd = () => best() >= MOST_GOAL;
    /** Everything they know was in the best run, so only a lesson leads on. */
    const isSpent = () => best() > 0 && learned() <= best();
    const known = () => Math.min(learned(), aim().at) - best();
    const climb = createMemo(() =>
        climbOf({ stops: props.overview.stops, goal: aim().at, reached: props.prefs.flags }),
    );
    const pos = () => {
        const to = climb().posOf(best());

        return to - (1 - come()) * Math.min(BELOW, to);
    };
    const next = () => nextGoal(best(), MOST_GOAL);

    const pick = (goal: number): void => {
        props.onPrefer(setGoal(props.prefs, goal, best()));
        setAsking(false);
    };

    const learn = (): void =>
        props.onStart(nextStep(nextUp(props.overview.learning, props.plans), props.plans).activity);

    onMount(() => {
        comeIn(foot, 160, "translateY(14px)", 260);
        const walk = play(
            WAIT + WALK,
            (ms) => setCome(smooth(part(ms, WAIT, WALK))),
            () => {},
        );
        onCleanup(walk.stop);
    });

    return (
        <main class={styles.page}>
            <PageHead
                title={`Goal ${count(aim().at)}`}
                onBack={props.onBack}
                button={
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
                }
            >
                <p>
                    <span>{isThere() ? "Reached! Your flag stays." : `${count(aim().left)} to go`}</span>
                    <Show when={!isThere() && known() > 0}>
                        <span>{count(known())} learned already</span>
                    </Show>
                </p>
            </PageHead>
            <Road
                climb={climb()}
                pos={pos()}
                digits={best()}
                learned={learned()}
                today={props.overview.today.day}
                mood={come() > 0 && come() < 1 ? "running" : isThere() ? "proud" : "happy"}
                isOpen
            />
            <Show when={!isAtEnd()}>
                <div ref={foot} class={styles.foot}>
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
                </div>
            </Show>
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
