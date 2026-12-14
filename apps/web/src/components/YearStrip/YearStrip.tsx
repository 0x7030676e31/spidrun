import type { CalendarDay, DayKey } from "@spidrun/core";
import { For, type JSX, onMount, Show } from "solid-js";

import { formatDay, MONTH_NAMES } from "../../lib/format";
import styles from "./YearStrip.module.scss";

interface YearStripProps {
    weeks: CalendarDay[][];
    /** Called with the week's Monday. */
    onPickWeek(monday: DayKey): void;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
// A month name needs this many week columns to fit before the next one starts.
const LABEL_WEEKS = 3;

/** Every other month, counted from the date, so neighbouring months read apart. */
const monthAlt = (day: DayKey): boolean => Number(day.slice(5, 7)) % 2 === 0;

interface MonthLabel {
    week: number;
    text: string;
}

/** A label over each week where a month begins; the year shows on the first label and on January. */
function monthLabels(weeks: CalendarDay[][]): MonthLabel[] {
    const starts = weeks.flatMap((week, index) => {
        const first = index === 0 ? week[0] : week.find((cell) => cell.date === 1);

        return first === undefined ? [] : [{ week: index, day: first.day }];
    });
    const shown = starts.filter(
        (start, i) => i > 0 || (starts[1]?.week ?? Infinity) - start.week >= LABEL_WEEKS,
    );

    return shown.map((start, i) => {
        const [year, month] = start.day.split("-").map(Number);
        const name = (MONTH_NAMES[(month ?? 1) - 1] ?? "").slice(0, 3);

        return { week: start.week, text: i === 0 || month === 1 ? `${name} ${year}` : name };
    });
}

/** The last 52 weeks, one column per week, one numbered square per day, opened at the newest week. */
export default function YearStrip(p: YearStripProps): JSX.Element {
    let scroller: HTMLDivElement | undefined;

    onMount(() => {
        if (scroller) {
            scroller.scrollLeft = scroller.scrollWidth;
        }
    });

    return (
        <div class={styles.scroller} ref={scroller}>
            <div class={styles.strip} style={{ "--weeks": p.weeks.length }}>
                <For each={monthLabels(p.weeks)}>
                    {(label) => (
                        <span class={styles.month} style={{ "grid-column": label.week + 1 }} data-year-month>
                            {label.text}
                        </span>
                    )}
                </For>
                <For each={p.weeks}>
                    {(week, index) => (
                        <button
                            type="button"
                            class={styles.week}
                            style={{ "grid-column": index() + 1 }}
                            aria-label={`Week of ${formatDay(week[0]?.day ?? "")}`}
                            onClick={() => p.onPickWeek(week[0]?.day ?? "")}
                        >
                            <For each={week.filter((cell) => cell.state !== "future")}>
                                {(cell) => (
                                    <span
                                        class={styles.day}
                                        data-year-day={cell.day}
                                        data-state={cell.state}
                                        data-today={cell.today ? "" : undefined}
                                        data-month-alt={monthAlt(cell.day) ? "" : undefined}
                                    >
                                        <span class={styles.date}>{cell.date}</span>
                                        <Show when={cell.newBest}>
                                            <span class={styles.best} />
                                        </Show>
                                    </span>
                                )}
                            </For>
                        </button>
                    )}
                </For>
                <div class={styles.weekdays} data-year-weekdays aria-hidden="true">
                    <For each={WEEKDAYS}>{(name) => <span>{name}</span>}</For>
                </div>
            </div>
        </div>
    );
}
