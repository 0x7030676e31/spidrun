import { accuracyOf, digitsIn, type Mode, type Run } from "@spidrun/core";
import { For, Show } from "solid-js";

import type { Outcome } from "../../account/account";
import { count, duration, pace, percent } from "../../lib/format";
import { Bar } from "../../ui/Bar";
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

/** The numbers of a session, and what it earned. */
export function Facts(props: {
    outcome: Outcome;
    /** The page has come in, so what was earned can go into its bar. */
    isIn: boolean;
}) {
    return (
        <Show when={props.outcome.run}>
            {(run) => (
                <>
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
                    <Earned outcome={props.outcome} isIn={props.isIn} />
                </>
            )}
        </Show>
    );
}

/** The XP going into its bar, and the coins. A new level has a page of its own instead. */
function Earned(props: { outcome: Outcome; isIn: boolean }) {
    const { before, after, run } = props.outcome;
    const isUp = after.level.level > before.level.level;
    const xp = after.level.into - before.level.into;
    const coins = Math.floor((run?.coins ?? 0) / 100);
    const { into, needs } = after.level;

    const Coins = () => (
        <span data-stat="coins">
            <CoinIcon />+{count(coins)}
            {run?.boosted?.coin === undefined ? "" : ", doubled"}
        </span>
    );

    return (
        <Show
            when={!isUp && xp > 0}
            fallback={
                <Show when={coins > 0}>
                    <div class={styles.earned} data-alone>
                        <p>
                            <Coins />
                        </p>
                    </div>
                </Show>
            }
        >
            <div class={styles.earned}>
                <Bar share={(props.isIn ? into : before.level.into) / needs} still />
                <p>
                    <span data-stat="xp">
                        +{count(xp)} XP{run?.boosted?.xp === undefined ? "" : ", doubled"}
                    </span>
                    <Show
                        when={coins > 0}
                        fallback={
                            <small>
                                {count(needs - into)} to level {count(after.level.level + 1)}
                            </small>
                        }
                    >
                        <Coins />
                    </Show>
                </p>
            </div>
        </Show>
    );
}
