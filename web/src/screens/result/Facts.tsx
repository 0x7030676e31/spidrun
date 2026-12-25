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
                    <Earned outcome={props.outcome} isIn={props.isIn} />
                </>
            )}
        </Show>
    );
}

const coinsOf = (run: Run): number => Math.floor((run.coins ?? 0) / 100);

/** The XP going into the bar of the player's level. A new level has a page of its own instead. */
function Earned(props: { outcome: Outcome; isIn: boolean }) {
    const { before, after, run } = props.outcome;
    const { into, needs, level } = after.level;
    const xp = into - before.level.into;

    return (
        <Show when={level === before.level.level && xp > 0}>
            <div class={styles.earned}>
                <p>
                    <span>Level {count(level)}</span>
                    <span data-stat="xp">
                        +{count(xp)} XP{run?.boosted?.xp === undefined ? "" : ", doubled"}
                    </span>
                </p>
                <Bar share={(props.isIn ? into : before.level.into) / needs} still />
            </div>
        </Show>
    );
}
