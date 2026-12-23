import type { Overview } from "@spidrun/core";
import { Show } from "solid-js";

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
    /** Missing in a build that has nowhere to sign in to. */
    onAccount?: () => void;
}

export function TopBar(props: TopBarProps) {
    const me = () => props.overview;

    return (
        <header class={styles.bar}>
            <span
                class={styles.stat}
                data-off={!me().today.done || undefined}
                role="img"
                aria-label={`Streak: ${days(me().streak)}, ${me().today.done ? "done" : "not done"} today`}
            >
                <FlameIcon lit={me().today.done ? heatOf(me().streak).icon : null} />
                <b data-stat="streak">{count(me().streak)}</b>
            </span>
            <span class={styles.stat} role="img" aria-label={`${count(me().coins)} coins`}>
                <CoinIcon />
                <b data-stat="coins">{count(me().coins)}</b>
            </span>
            <span
                class={styles.stat}
                data-off={me().best.ranked === 0 || undefined}
                role="img"
                aria-label={`Best ranked run: ${count(me().best.ranked)} digits`}
            >
                <TrophyIcon won={me().best.ranked > 0} />
                <b data-stat="best">{count(me().best.ranked)}</b>
            </span>
            <button
                type="button"
                class={styles.me}
                style={{ "--into": `${(100 * me().level.into) / me().level.needs}%` }}
                aria-label={["Account", `level ${me().level.level}`, props.sync?.title]
                    .filter(Boolean)
                    .join(", ")}
                disabled={!props.onAccount}
                onClick={() => props.onAccount?.()}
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
