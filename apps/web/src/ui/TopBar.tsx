import type { Overview } from "@spidrun/core";

import { count } from "../lib/format";
import { heatOf } from "../lib/heat";
import { CoinIcon, FlameIcon, TrophyIcon } from "./icons";
import { Rho } from "./Rho";
import styles from "./TopBar.module.scss";

const days = (n: number): string => `${count(n)} ${n === 1 ? "day" : "days"}`;

export function TopBar(props: { overview: Overview }) {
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
            <span
                class={styles.me}
                style={{ "--into": `${(100 * me().level.into) / me().level.needs}%` }}
                role="img"
                aria-label={`Level ${me().level.level}`}
            >
                <span class={styles.face}>
                    <Rho mood="happy" />
                </span>
                <b data-stat="level">{me().level.level}</b>
            </span>
        </header>
    );
}
