import { For } from "solid-js";

import { addMonths, daysOf, MONTHS, type MonthKey, weekdayOf } from "../../lib/calendar";
import type { MarkOf } from "./marks";
import { days } from "./words";
import styles from "./Year.module.scss";

interface YearProps {
    year: number;
    first: MonthKey;
    last: MonthKey;
    markOf: MarkOf;
    onPick: (month: MonthKey) => void;
}

/** Twelve small months. */
export function Year(props: YearProps) {
    return (
        <div class={styles.year}>
            <For each={MONTHS}>
                {(name, i) => {
                    const month = () => addMonths(`${props.year}-01`, i());
                    const kept = () => daysOf(month()).filter((day) => props.markOf(day) === "done").length;

                    return (
                        <button
                            type="button"
                            disabled={month() < props.first || month() > props.last}
                            aria-label={`${name} ${props.year}, streak on ${days(kept())}`}
                            onClick={() => props.onPick(month())}
                        >
                            <b>{name.slice(0, 3)}</b>
                            <span>
                                <For each={daysOf(month())}>
                                    {(day, k) => (
                                        <i
                                            data-mark={props.markOf(day)}
                                            style={
                                                k() === 0
                                                    ? { "grid-column-start": weekdayOf(day) + 1 }
                                                    : undefined
                                            }
                                        />
                                    )}
                                </For>
                            </span>
                        </button>
                    );
                }}
            </For>
        </div>
    );
}
