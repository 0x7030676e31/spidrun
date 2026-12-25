import { accuracyOf, digitsIn, type Mode, type Run } from "@spidrun/core";
import { For, Show } from "solid-js";

import type { Outcome } from "../../account/account";
import { count, duration, pace, percent } from "../../lib/format";
import styles from "./Facts.module.scss";

type Fact = readonly [value: string, label: string];

/** One slip ends these, so how much was right says nothing. */
const FLAWLESS: ReadonlySet<Mode> = new Set(["pass", "mercy"]);

/** How a session went, always as a number over what it is, like the row above the digits while typing. */
export function factsOf(run: Run): Fact[] {
    const digits = digitsIn(run);
    const right = accuracyOf([run]);

    return [
        ...(run.ms ? [[duration(run.ms), "time"] as const] : []),
        // Part of a lesson is copied, so its time says nothing about how fast it was typed.
        ...(run.mode === "learn"
            ? [[count(digits), "from memory"] as const]
            : run.ms
              ? [[pace(digits, run.ms), "per second"] as const]
              : []),
        ...(right !== null && !FLAWLESS.has(run.mode) ? [[percent(right), "correct"] as const] : []),
    ];
}

/** The numbers of a session. */
export function Facts(props: { outcome: Outcome }) {
    return (
        <Show when={props.outcome.run}>
            {(run) => (
                <dl class={styles.facts}>
                    <For each={factsOf(run())}>
                        {([value, label]) => (
                            <div>
                                <dt>{label}</dt>
                                <dd>{value}</dd>
                            </div>
                        )}
                    </For>
                </dl>
            )}
        </Show>
    );
}
