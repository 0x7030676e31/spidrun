import type { DayKey, DayLog } from "@spidrun/core";
import { createEffect, createSignal, on, Show } from "solid-js";

import { addMonths, type MonthKey, monthName, monthOf, weekOf, yearOf } from "../../lib/calendar";
import { EASE_OUT, isCalm } from "../../lib/motion";
import { NextIcon } from "../../ui/icons";
import { FreezeArt } from "../../ui/rewardArt";
import styles from "./Calendar.module.scss";
import { Day } from "./Day";
import { Month } from "./Month";
import type { Mark } from "./marks";
import { Year } from "./Year";

/** A swipe goes at least this far, in px, and twice as far sideways as down. */
const SWIPE = 48;

export interface CalendarHandle {
    /** Shows what was typed on a day, wherever the calendar is. */
    open: (day: DayKey) => void;
}

interface CalendarProps {
    log: DayLog;
    forgiven: ReadonlySet<DayKey>;
    first: DayKey;
    today: DayKey;
    ref: (handle: CalendarHandle) => void;
}

/** A month of days, or a year of small months. A day opens what was typed on it. */
export function Calendar(props: CalendarProps) {
    let view!: HTMLDivElement;
    let box!: HTMLDivElement;
    let title!: HTMLButtonElement;
    const [month, setMonth] = createSignal<MonthKey>(monthOf(props.today));
    const [isYear, setYear] = createSignal(false);
    const [day, setDay] = createSignal<DayKey | null>(null);

    const markOf = (key: DayKey): Mark => {
        if (key > props.today) {
            return "future";
        }

        const at = props.log.days.get(key);

        if (at?.done) {
            return "done";
        }

        return props.forgiven.has(key) ? "frozen" : at ? "played" : "none";
    };
    const isFull = (key: DayKey): boolean => weekOf(key).every((one) => markOf(one) === "done");

    const isFirst = () =>
        isYear() ? yearOf(month()) <= yearOf(props.first) : month() <= monthOf(props.first);
    const isLast = () =>
        isYear() ? yearOf(month()) >= yearOf(props.today) : month() >= monthOf(props.today);

    /** Changes the day under the grid and lets the page below follow its new height. */
    const show = (next: DayKey | null): void => {
        const before = box.offsetHeight;
        setDay(next);
        const after = box.offsetHeight;

        if (isCalm()) {
            return;
        }

        if (before !== after) {
            box.animate([{ height: `${before}px` }, { height: `${after}px` }], {
                duration: 220,
                easing: EASE_OUT,
            });
        }

        box.firstElementChild?.animate(
            [
                { opacity: 0, transform: "translateY(4px)" },
                { opacity: 1, transform: "none" },
            ],
            { duration: 200, easing: "ease-out" },
        );
    };

    const comeFrom = (from: string): void => {
        if (!isCalm()) {
            view.animate(
                [
                    { opacity: 0, transform: from },
                    { opacity: 1, transform: "none" },
                ],
                { duration: 240, easing: EASE_OUT },
            );
        }
    };

    const move = (step: 1 | -1): void => {
        if (step > 0 ? isLast() : isFirst()) {
            return;
        }

        const to = addMonths(month(), step * (isYear() ? 12 : 1));
        // Moving by a year can end outside of what was played.
        const [oldest, newest] = [monthOf(props.first), monthOf(props.today)];

        if (day() !== null) {
            show(null);
        }

        setMonth([oldest, to, newest].sort()[1] ?? to);
        comeFrom(`translateX(${step * 28}px)`);
    };

    const look = (year: boolean): void => {
        if (year && day() !== null) {
            show(null);
        }

        setYear(year);
        comeFrom("scale(0.97)");
    };

    let touch: Touch | undefined;

    const swipe = (end: Touch | undefined): void => {
        const start = touch;
        touch = undefined;

        if (start && end) {
            const x = end.clientX - start.clientX;
            const y = end.clientY - start.clientY;

            if (Math.abs(x) > SWIPE && Math.abs(x) > 2 * Math.abs(y)) {
                move(x < 0 ? 1 : -1);
            }
        }
    };

    // A day that has gone out of view would leave its list behind.
    createEffect(
        on(
            () => props.today,
            () => day() === null && setMonth(monthOf(props.today)),
            { defer: true },
        ),
    );

    props.ref({
        open(key) {
            setMonth(monthOf(key));
            setYear(false);
            show(key);
            box.scrollIntoView({ block: "center", behavior: isCalm() ? "auto" : "smooth" });
        },
    });

    return (
        <section class={styles.calendar} aria-label="Your days">
            <div class={styles.nav}>
                <button type="button" aria-label="Earlier" disabled={isFirst()} onClick={() => move(-1)}>
                    <NextIcon />
                </button>
                <h2>
                    <button
                        ref={title}
                        type="button"
                        class={styles.title}
                        data-year={isYear() || undefined}
                        aria-label={
                            isYear()
                                ? `${yearOf(month())}, show a month`
                                : `${monthName(month())} ${yearOf(month())}, show the year`
                        }
                        onClick={() => look(!isYear())}
                    >
                        {isYear() ? yearOf(month()) : `${monthName(month())} ${yearOf(month())}`}
                        <NextIcon />
                    </button>
                </h2>
                <button type="button" aria-label="Later" disabled={isLast()} onClick={() => move(1)}>
                    <NextIcon />
                </button>
            </div>
            <div
                ref={view}
                class={styles.view}
                onTouchStart={(event) => {
                    touch = event.touches[0];
                }}
                onTouchEnd={(event) => swipe(event.changedTouches[0])}
            >
                <Show
                    when={isYear()}
                    fallback={
                        <Month
                            month={month()}
                            today={props.today}
                            picked={day()}
                            markOf={(key) => (isFull(key) ? "full" : markOf(key))}
                            isBest={(key) => props.log.days.get(key)?.record != null}
                            onPick={(key) => show(day() === key ? null : key)}
                        />
                    }
                >
                    <Year
                        year={yearOf(month())}
                        first={monthOf(props.first)}
                        last={monthOf(props.today)}
                        markOf={markOf}
                        onPick={(next) => {
                            setMonth(next);
                            look(false);
                            title.focus({ preventScroll: true });
                        }}
                    />
                </Show>
            </div>
            <ul class={styles.key} aria-hidden="true">
                <Show when={!isYear()}>
                    <li>
                        <i data-mark="full" />
                        Full week
                    </li>
                </Show>
                <li>
                    <i data-mark="done" data-small={isYear() || undefined} />
                    Streak day
                </li>
                <li>
                    <Show when={isYear()} fallback={<FreezeArt />}>
                        <i data-mark="frozen" data-small />
                    </Show>
                    Streak frozen
                </li>
                <li>
                    <i data-mark="played" data-small={isYear() || undefined} />
                    Played, goal missed
                </li>
            </ul>
            <div ref={box} class={styles.fold}>
                <Show when={day()}>
                    {(key) => (
                        <Day
                            log={props.log}
                            key={key()}
                            today={props.today}
                            frozen={props.forgiven.has(key())}
                        />
                    )}
                </Show>
            </div>
        </section>
    );
}
