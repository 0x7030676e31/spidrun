import { type DayKey, dayLogOf, type Run } from "@spidrun/core";
import { createMemo, Show } from "solid-js";

import { monthName, yearOf } from "../../lib/calendar";
import { Button } from "../../ui/Button";
import { Rho } from "../../ui/Rho";
import scroll from "../home/Page.module.scss";
import { ShareButton } from "../share/ShareButton";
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

/** All of it together, the days, and how far the player gets. */
export function Stats(props: StatsProps) {
    let calendar!: CalendarHandle;
    const log = createMemo(() => dayLogOf(props.runs));

    return (
        <main class={`${scroll.page} ${styles.stats}`}>
            <Show when={log().first} fallback={<Nothing onRun={props.onRun} />}>
                {(first) => (
                    <>
                        <section class={styles.soFar}>
                            <Rho mood="proud" />
                            <div>
                                <h1>{digits(log().digits)} typed</h1>
                                <p>
                                    <Show
                                        when={log().ms > 0}
                                        fallback={`Since ${monthName(first())} ${yearOf(first())}.`}
                                    >
                                        <b>{hours(log().ms)}</b> since {monthName(first())} {yearOf(first())}.
                                    </Show>
                                    <Show when={props.longest > 0}>
                                        {" "}
                                        Longest streak: <b>{days(props.longest)}</b>.
                                    </Show>
                                </p>
                            </div>
                            <ShareButton
                                what={{
                                    kind: "totals",
                                    digits: log().digits,
                                    time: log().ms > 0 ? hours(log().ms) : "",
                                    since: `${monthName(first())} ${yearOf(first())}`,
                                }}
                            />
                        </section>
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
