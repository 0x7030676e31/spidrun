import { accuracyOf, digitsIn, type Mode, type Run } from "@spidrun/core";
import { For, Show } from "solid-js";

import type { Outcome } from "../../account/account";
import { count, duration, pace, percent } from "../../lib/format";
import { CoinIcon } from "../../ui/icons";
import styles from "./Facts.module.scss";

type Fact = readonly [value: string, label: string];

/** One slip ends these, so how much was right says nothing. */
const FLAWLESS: ReadonlySet<Mode> = new Set(["pass", "mercy"]);

/**
 * How a session went, always as a number over what it is, like the row above the digits while typing. Two at most, the
 * ones that say something about this mode. Stats has the rest.
 */
export function factsOf(run: Run): Fact[] {
    const digits = digitsIn(run);
    const right = accuracyOf([run]);
    const time = run.ms ? [[duration(run.ms), "time"] as const] : [];
    // Part of a lesson is copied, so its time says nothing about how fast it was typed.
    const speed =
        run.mode === "learn"
            ? [[count(digits), "from memory"] as const]
            : run.ms
              ? [[pace(digits, run.ms), "per second"] as const]
              : [];

    return right === null || FLAWLESS.has(run.mode)
        ? [...time, ...speed]
        : [...speed, [percent(right), "correct"]];
}

/** The numbers of a session, and the coins it earned. */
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
                    <Show when={coinsOf(run()) > 0}>
                        <div>
                            <dt>{run().boosted?.coin === undefined ? "earned" : "doubled"}</dt>
                            <dd data-stat="coins">
                                <CoinIcon />
                                {count(coinsOf(run()))}
                            </dd>
                        </div>
                    </Show>
                </dl>
            )}
        </Show>
    );
}

const coinsOf = (run: Run): number => Math.floor((run.coins ?? 0) / 100);
