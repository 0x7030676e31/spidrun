import type { CalendarDay, DayKey } from "@spidrun/core";
import { For, type JSX } from "solid-js";

import { formatDay } from "../../lib/format";
import styles from "./YearStrip.module.scss";

interface YearStripProps {
    weeks: CalendarDay[][];
    /** Called with the week's Monday. */
    onPickWeek(monday: DayKey): void;
}

/** The last 52 weeks, one column per week, one square per day. */
export default function YearStrip(p: YearStripProps): JSX.Element {
    return (
        <div class={styles.strip}>
            <For each={p.weeks}>
                {(week) => (
                    <button
                        type="button"
                        class={styles.week}
                        aria-label={`Week of ${formatDay(week[0]?.day ?? "")}`}
                        onClick={() => p.onPickWeek(week[0]?.day ?? "")}
                    >
                        <For each={week}>
                            {(cell) => (
                                <span
                                    class={styles.day}
                                    data-year-day={cell.day}
                                    data-state={cell.state}
                                    data-today={cell.today ? "" : undefined}
                                />
                            )}
                        </For>
                    </button>
                )}
            </For>
        </div>
    );
}
