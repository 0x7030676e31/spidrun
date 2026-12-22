import { type Run, sizeOf } from "@spidrun/core";
import { Show } from "solid-js";

import { duration, pace } from "../../lib/format";
import { xpOf } from "../../lib/words";
import { TimerIcon } from "../../ui/icons";
import styles from "./Facts.module.scss";

/** What a session earned and how it went. An interrupted one says nothing about time. */
export function Facts(props: { run: Run | null; pace?: boolean }) {
    const digits = (run: Run): number => run.earned.reduce((sum, span) => sum + sizeOf(span), 0);

    return (
        <div class={styles.facts}>
            <Show when={props.run}>
                {(run) => (
                    <>
                        <Show when={xpOf(run())}>{(xp) => <b class={styles.xp}>{xp()}</b>}</Show>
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
                    </>
                )}
            </Show>
        </div>
    );
}
