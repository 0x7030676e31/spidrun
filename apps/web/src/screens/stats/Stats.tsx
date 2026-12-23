import { type DayKey, dayLogOf, type Run } from "@spidrun/core";
import { createMemo, Show } from "solid-js";

import { monthName, yearOf } from "../../lib/calendar";
import { Button } from "../../ui/Button";
import { Rho } from "../../ui/Rho";
import scroll from "../home/Page.module.scss";
import { Calendar, type CalendarHandle } from "./Calendar";
import { Chart } from "./Chart";
import styles from "./Stats.module.scss";
import { days, digits, hours } from "./words";

interface StatsProps {
    runs: readonly Run[];
    /** The most days in a row. */
    longest: number;
    /** Missed days that took a freeze. */
    forgiven: ReadonlySet<DayKey>;
    today: DayKey;
    onRun: () => void;
}

/** The days, how far the player gets, and all of it together. */
export function Stats(props: StatsProps) {
    let calendar!: CalendarHandle;
    const log = createMemo(() => dayLogOf(props.runs));

    return (
        <main class={`${scroll.page} ${styles.stats}`}>
            <Show when={log().first} fallback={<Nothing onRun={props.onRun} />}>
                {(first) => (
                    <>
                        <h1 class={styles.hidden}>Stats</h1>
                        <Calendar
                            log={log()}
                            forgiven={props.forgiven}
                            first={first()}
                            today={props.today}
                            ref={(handle) => {
                                calendar = handle;
                            }}
                        />
                        <Chart log={log()} today={props.today} onOpenDay={(day) => calendar.open(day)} />
                        <section class={styles.soFar}>
                            <Rho mood="proud" />
                            <p>
                                Since {monthName(first())} {yearOf(first())} you've typed{" "}
                                <b>{digits(log().digits)}</b>
                                <Show when={log().ms > 0}>
                                    {" "}
                                    in <b>{hours(log().ms)}</b>
                                </Show>
                                .
                                <Show when={props.longest > 0}>
                                    {" "}
                                    Your longest streak was <b>{days(props.longest)}</b>.
                                </Show>
                            </p>
                        </section>
                    </>
                )}
            </Show>
        </main>
    );
}

function Nothing(props: { onRun: () => void }) {
    return (
        <section class={styles.nothing}>
            <Rho mood="thinking" />
            <h1>Your first run starts it</h1>
            <p>How far you get, your days and your totals show up here.</p>
            <Button kind="main" onClick={() => props.onRun()}>
                Start a run
            </Button>
        </section>
    );
}
