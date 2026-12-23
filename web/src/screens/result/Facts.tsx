import { type Run, sizeOf } from "@spidrun/core";
import { Show } from "solid-js";

import type { Outcome } from "../../account/account";
import { duration, pace } from "../../lib/format";
import { newSteps, TRACK_LOOK, trackTarget } from "../../lib/trackLook";
import { AwardIcon, TimerIcon } from "../../ui/icons";
import styles from "./Facts.module.scss";

interface FactsProps {
    outcome: Outcome;
    /** What happened isn't what the page is about. */
    without?: boolean;
    pace?: boolean;
}

/** How a session went, and the achievements it reached. An interrupted one says nothing about time. */
export function Facts(props: FactsProps) {
    const run = () => (props.without ? null : props.outcome.run);
    const steps = newSteps(props.outcome.before.achievements, props.outcome.after.achievements);
    const [only] = steps;
    const digits = (run: Run): number => run.earned.reduce((sum, span) => sum + sizeOf(span), 0);

    return (
        <div class={styles.facts}>
            <Show when={run()}>
                {(run) => (
                    <>
                        <Show when={run().ms}>
                            {(ms) => (
                                <>
                                    <span>
                                        <TimerIcon />
                                        <b>{duration(ms())}</b>
                                    </span>
                                    <Show when={props.pace}>
                                        <span>
                                            <b>{pace(digits(run()), ms())}</b> digits/s
                                        </span>
                                    </Show>
                                </>
                            )}
                        </Show>
                        <Show when={only}>
                            {(step) => (
                                <span>
                                    <AwardIcon />
                                    <Show
                                        when={steps.length === 1}
                                        fallback={
                                            <>
                                                <b>{steps.length}</b> achievements
                                            </>
                                        }
                                    >
                                        {TRACK_LOOK[step().id].name}
                                        <b>{trackTarget(step().id, step().at)}</b>
                                    </Show>
                                </span>
                            )}
                        </Show>
                    </>
                )}
            </Show>
        </div>
    );
}
