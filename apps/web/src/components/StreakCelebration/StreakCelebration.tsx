import type { CalendarDay } from "@spidrun/core";
import { For, type JSX, onCleanup, onMount } from "solid-js";

import Icon from "../Icon/Icon";
import styles from "./StreakCelebration.module.scss";

interface StreakCelebrationProps {
    /** The streak this run just made, today included. */
    streak: number;
    /** This week, Monday to Sunday, as it stood before the run: today counts as done here. */
    week: readonly CalendarDay[];
    onContinue(): void;
}

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

/** The full-screen moment after the run that makes today done: the flame grows, the count rolls up, the week fills in. */
export default function StreakCelebration(p: StreakCelebrationProps): JSX.Element {
    const stateOf = (cell: CalendarDay): CalendarDay["state"] => (cell.today ? "done" : cell.state);

    // Escape, and so Android's back button, moves on to the results instead of leaving the page.
    const onKey = (event: KeyboardEvent): void => {
        if (event.key === "Escape") {
            event.preventDefault();
            p.onContinue();
        }
    };

    onMount(() => document.addEventListener("keydown", onKey));
    onCleanup(() => document.removeEventListener("keydown", onKey));

    return (
        <div class={styles.celebration} data-streak-celebration>
            <div class={styles.flame} aria-hidden="true">
                <Icon name="flame" size={112} stroke={2} />
            </div>
            <h1 class={styles.count} aria-label={`${p.streak} day streak`}>
                <span class={styles.roll} aria-hidden="true">
                    <span class={styles.from} data-count-from>
                        {p.streak - 1}
                    </span>
                    <span class={styles.to} data-count-to>
                        {p.streak}
                    </span>
                </span>
                <span class={styles.label} aria-hidden="true">
                    day streak
                </span>
            </h1>
            <ol class={styles.week} aria-hidden="true">
                <For each={p.week}>
                    {(cell, i) => (
                        <li
                            class={styles.day}
                            data-week-day={cell.day}
                            data-state={stateOf(cell)}
                            data-today={cell.today ? "" : undefined}
                            style={{ "--i": i() }}
                        >
                            <span class={styles.letter}>{WEEKDAYS[i()]}</span>
                            <span class={styles.dot}>
                                {stateOf(cell) === "done" && <Icon name="check" size={16} stroke={3} />}
                            </span>
                        </li>
                    )}
                </For>
            </ol>
            <button
                type="button"
                data-variant="primary"
                class={styles.continue}
                onClick={() => p.onContinue()}
            >
                Continue
            </button>
        </div>
    );
}
