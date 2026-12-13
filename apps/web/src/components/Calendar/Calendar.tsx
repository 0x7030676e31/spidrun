import type { CalendarDay, DayKey } from "@spidrun/core";
import { For, type JSX, Show } from "solid-js";

import { MONTH_NAMES } from "../../lib/format";
import Icon from "../Icon/Icon";
import styles from "./Calendar.module.scss";

interface CalendarProps {
    weeks: (CalendarDay | null)[][];
    /** e.g. "December 2026". */
    title: string;
    canPrev: boolean;
    canNext: boolean;
    onMove(step: -1 | 1): void;
    selected: DayKey | null;
    onSelect(day: DayKey): void;
}

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const SWIPE_PX = 48;

const STATE_WORDS: Record<CalendarDay["state"], string> = {
    done: "done",
    frozen: "frozen",
    played: "played, not done",
    empty: "not played",
    future: "upcoming",
};

/** What a screen reader says for a day, since its state is otherwise only a colour. */
function dayLabel(cell: CalendarDay): string {
    const month = MONTH_NAMES[Number(cell.day.slice(5, 7)) - 1] ?? "";
    const marks = [
        cell.today ? "today" : null,
        cell.newBest ? "new best" : null,
        cell.challenge ? "challenge passed" : null,
    ].filter((mark) => mark !== null);

    return [`${cell.date} ${month}`, STATE_WORDS[cell.state], ...marks].join(", ");
}

function cellAttrs(cell: CalendarDay, selected: DayKey | null) {
    return {
        class: styles.day,
        "aria-label": dayLabel(cell),
        "data-calendar-day": cell.day,
        "data-state": cell.state,
        "data-today": cell.today ? "" : undefined,
        "data-challenge": cell.challenge ? "" : undefined,
        "data-new-best": cell.newBest ? "" : undefined,
        "data-join-left": cell.joinLeft ? "" : undefined,
        "data-join-right": cell.joinRight ? "" : undefined,
        "data-selected": selected === cell.day ? "" : undefined,
    };
}

function Marks(p: { cell: CalendarDay }): JSX.Element {
    return (
        <>
            <span class={styles.date} aria-hidden="true">
                {p.cell.date}
            </span>
            <Show when={p.cell.newBest}>
                <span class={styles.best} aria-hidden="true" />
            </Show>
        </>
    );
}

const KEY: { state: CalendarDay["state"] | "best"; label: string }[] = [
    { state: "done", label: "Done" },
    { state: "frozen", label: "Frozen" },
    { state: "played", label: "Played" },
    { state: "best", label: "New best" },
];

/** A month of days, Monday first, with arrows and a swipe to move between months. */
export default function Calendar(p: CalendarProps): JSX.Element {
    let swipeFrom: number | null = null;

    const onPointerUp = (event: PointerEvent): void => {
        if (swipeFrom === null) {
            return;
        }

        const dx = event.clientX - swipeFrom;
        swipeFrom = null;

        if (dx <= -SWIPE_PX && p.canNext) {
            p.onMove(1);
        } else if (dx >= SWIPE_PX && p.canPrev) {
            p.onMove(-1);
        }
    };

    return (
        <div class={styles.calendar}>
            <div class={styles.head}>
                <button
                    type="button"
                    class={styles.arrow}
                    aria-label="Previous month"
                    disabled={!p.canPrev}
                    onClick={() => p.onMove(-1)}
                >
                    <Icon name="back" size={20} stroke={2.5} />
                </button>
                <h3 data-calendar-month>{p.title}</h3>
                <button
                    type="button"
                    class={styles.arrow}
                    aria-label="Next month"
                    disabled={!p.canNext}
                    onClick={() => p.onMove(1)}
                >
                    <Icon name="forward" size={20} stroke={2.5} />
                </button>
            </div>
            <div
                class={styles.grid}
                onPointerDown={(event) => {
                    swipeFrom = event.clientX;
                }}
                onPointerUp={onPointerUp}
                onPointerCancel={() => {
                    swipeFrom = null;
                }}
            >
                <For each={WEEKDAYS}>{(name) => <span class={styles.weekday}>{name}</span>}</For>
                <For each={p.weeks.flat()}>
                    {(cell) => (
                        <Show when={cell} fallback={<span />}>
                            {(day) => (
                                <Show
                                    when={day().hasRuns}
                                    fallback={
                                        <span {...cellAttrs(day(), p.selected)}>
                                            <Marks cell={day()} />
                                        </span>
                                    }
                                >
                                    <button
                                        type="button"
                                        {...cellAttrs(day(), p.selected)}
                                        aria-pressed={p.selected === day().day}
                                        onClick={() => p.onSelect(day().day)}
                                    >
                                        <Marks cell={day()} />
                                    </button>
                                </Show>
                            )}
                        </Show>
                    )}
                </For>
            </div>
            <ul class={styles.key} data-calendar-key>
                <For each={KEY}>
                    {(item) => (
                        <li>
                            <span class={styles.swatch} data-key={item.state} aria-hidden="true" />
                            {item.label}
                        </li>
                    )}
                </For>
            </ul>
        </div>
    );
}
