import { aimOf, type Overview, type Prefs } from "@spidrun/core";
import { createMemo, For, Show } from "solid-js";

import { count } from "../../lib/format";
import { Flag } from "../../ui/Flag";
import { NextIcon } from "../../ui/icons";
import { hereOf, labelOf, nearOf, type Step, shareOf, stepsTo } from "../journey/steps";
import { DiamondFace, StepFace } from "../learn/Node";
import styles from "./Profile.module.scss";

interface GoalRowProps {
    overview: Overview;
    prefs: Prefs;
    onOpen: () => void;
}

/** How many digits the player wants to recite in one run, and the stops of the path there that they are between. */
export function GoalRow(props: GoalRowProps) {
    const best = () => props.overview.best.ranked;
    const aim = () => aimOf(props.prefs, best());
    const steps = createMemo(() =>
        stepsTo({ stops: props.overview.stops, goal: aim().at, reached: props.prefs.flags }),
    );
    const next = () => (aim().left > 0 ? steps()[hereOf(steps(), best())] : undefined);
    const near = () => nearOf(steps(), best());

    const Face = (own: { step: Step }) => {
        const face = () =>
            ({
                label: labelOf(own.step.at),
                state: own.step.at <= best() ? "done" : own.step === next() ? "now" : "locked",
                parts: own.step === next() ? [{ digits: 1, done: shareOf(steps(), best()) }] : undefined,
            }) as const;

        return (
            <Show when={own.step.isLarge} fallback={<StepFace {...face()} />}>
                <DiamondFace {...face()} />
            </Show>
        );
    };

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
            <span class={styles.steps} aria-hidden="true">
                <For each={near().near}>{(step) => <Face step={step} />}</For>
                <Show when={near().isCut}>
                    <i />
                </Show>
                <Show when={steps().at(-1)}>{(goal) => <Face step={goal()} />}</Show>
            </span>
        </button>
    );
}
