import type { Overview } from "@spidrun/core";
import { Show } from "solid-js";

import { counting } from "../lib/counting";
import { count } from "../lib/format";
import { heatOf } from "../lib/heat";
import type { SyncWords } from "../lib/syncWords";
import { AlertIcon, CoinIcon, FlameIcon, TrophyIcon, WaitIcon } from "./icons";
import { Rho } from "./Rho";
import styles from "./TopBar.module.scss";

const days = (n: number): string => `${count(n)} ${n === 1 ? "day" : "days"}`;

interface TopBarProps {
    overview: Overview;
    /** What to say on the portrait about the copy in the account, if anything. */
    sync: SyncWords | null;
    onStreak: () => void;
    onCoins: () => void;
    onBest: () => void;
    onProfile: () => void;
}

export function TopBar(props: TopBarProps) {
    const me = () => props.overview;
    const coins = counting(() => me().coins);
    const best = () => Math.max(me().best.ranked, me().best.mercy);

    return (
        <header class={styles.bar}>
            <button
                type="button"
                class={styles.stat}
                data-off={!me().today.done || undefined}
                aria-label={`Streak: ${days(me().streak)}, ${me().today.done ? "done" : "not done"} today`}
                onClick={() => props.onStreak()}
            >
                <FlameIcon lit={me().today.done ? heatOf(me().streak).icon : null} />
                <b data-stat="streak">{count(me().streak)}</b>
            </button>
            <button
                type="button"
                class={styles.stat}
                aria-label={`${count(me().coins)} decimals to spend`}
                onClick={() => props.onCoins()}
            >
                <CoinIcon />
                <b data-stat="coins">{count(coins())}</b>
            </button>
            <button
                type="button"
                class={styles.stat}
                data-off={best() === 0 || undefined}
                aria-label={`Best run: ${count(best())} digits`}
                onClick={() => props.onBest()}
            >
                <TrophyIcon won={best() > 0} />
                <b data-stat="best">{count(best())}</b>
            </button>
            <button
                type="button"
                class={styles.me}
                style={{ "--into": `${(100 * me().level.into) / me().level.needs}%` }}
                aria-label={["Profile", `level ${me().level.level}`, props.sync?.title]
                    .filter(Boolean)
                    .join(", ")}
                onClick={() => props.onProfile()}
            >
                <span class={styles.face}>
                    <Rho mood="happy" />
                </span>
                <b data-stat="level">{me().level.level}</b>
                <Show when={props.sync?.trouble}>
                    {(trouble) => (
                        <i class={styles.badge} data-trouble={trouble()}>
                            {trouble() === "fail" ? <AlertIcon /> : <WaitIcon />}
                        </i>
                    )}
                </Show>
            </button>
        </header>
    );
}
