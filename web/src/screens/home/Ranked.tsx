import { type Challenge, type Overview, whoOf } from "@spidrun/core";
import { Show } from "solid-js";

import { count } from "../../lib/format";
import { Bar } from "../../ui/Bar";
import { Button } from "../../ui/Button";
import { NextIcon, TargetIcon, TickIcon } from "../../ui/icons";
import { Rho } from "../../ui/Rho";
import type { Place } from "./Home";
import scroll from "./Page.module.scss";
import { Practice } from "./Practice";
import rows from "./Practice.module.scss";
import styles from "./Ranked.module.scss";

interface RankedProps {
    overview: Overview;
    dare: Challenge | null;
    onOpen: (place: Place) => void;
}

export function Ranked(props: RankedProps) {
    const today = () => props.overview.today;
    const past = () => today().best - today().goal;

    return (
        <main class={scroll.page}>
            <Show when={today().reached} fallback={<ToReach overview={props.overview} />}>
                <section class={styles.goal} data-reached>
                    <Rho mood="cheer" />
                    <div>
                        <h1>
                            <TickIcon />
                            Goal reached!
                        </h1>
                        <p>
                            <span>
                                <b data-stat="today">{count(today().best)}</b> best today
                                {past() > 0 ? `, ${count(past())} past ${count(today().goal)}` : ""}
                            </span>
                        </p>
                    </div>
                </section>
            </Show>
            <Button kind="main" onClick={() => props.onOpen("room")}>
                Start a run
            </Button>
            <Show when={props.dare}>{(dare) => <Waiting dare={dare()} onOpen={props.onOpen} />}</Show>
            <Show when={!props.overview.fresh}>
                <Practice overview={props.overview} onOpen={props.onOpen} />
            </Show>
        </main>
    );
}

/** A friend's challenge that wasn't beaten yet. */
function Waiting(props: { dare: Challenge; onOpen: (place: Place) => void }) {
    return (
        <section class={`${rows.practice} ${styles.dare}`}>
            <ul>
                <li>
                    <button type="button" onClick={() => props.onOpen("dare")}>
                        <TargetIcon />
                        <span>
                            <b>
                                Beat {count(props.dare.digits)}
                                {props.dare.mode === "mercy" ? " in No Mercy" : ""}
                            </b>
                            <small>{whoOf(props.dare)} is waiting</small>
                        </span>
                        <NextIcon />
                    </button>
                </li>
            </ul>
        </section>
    );
}

function ToReach(props: { overview: Overview }) {
    const today = () => props.overview.today;

    return (
        <section class={styles.goal}>
            <Rho mood="running" />
            <Show
                when={props.overview.best.ranked > 0}
                fallback={
                    <div>
                        <h1>How far can you get?</h1>
                        <p>Type pi from the first digit. Nothing to lose.</p>
                    </div>
                }
            >
                <div>
                    <h1>Reach {count(today().goal)} today</h1>
                    <div class={styles.bar}>
                        <Bar share={today().best / today().goal} />
                    </div>
                    <p>
                        <span>
                            <b data-stat="today">{count(today().best)}</b> best today
                        </span>
                        <span>{count(today().goal - today().best)} to go</span>
                    </p>
                </div>
            </Show>
        </section>
    );
}
