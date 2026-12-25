import { addDays, type DayKey, type DayLog, digitsIn, isRanked, type Mode, type Run } from "@spidrun/core";
import { For, Show } from "solid-js";
import { Dynamic } from "solid-js/web";

import { dateOf, weekdayName } from "../../lib/calendar";
import { count } from "../../lib/format";
import { AgainIcon, BlanksIcon, FlameIcon, MapIcon, TimerIcon } from "../../ui/icons";
import styles from "./Day.module.scss";
import { MODE_NAMES, sumOf, whyNot } from "./words";

const MODE_ICONS: Partial<Record<Mode, typeof TimerIcon>> = {
    learn: MapIcon,
    pass: MapIcon,
    checkpoint: MapIcon,
    sequence: BlanksIcon,
    ranked: TimerIcon,
    place: TimerIcon,
    mercy: () => <FlameIcon lit={["#f4664f", "#ffc2b0"]} />,
};

/** More runs than this scroll. */
const FIT = 6;

/** Runs from digit 1 say how far they got, the others how much was typed. */
const sizeOfRun = (run: Run): number => (isRanked(run.mode) ? run.to : digitsIn(run));

/** What was typed on one day. */
export function Day(props: { log: DayLog; key: DayKey; today: DayKey; frozen: boolean }) {
    const day = () => props.log.days.get(props.key);
    const runs = () => [...(day()?.runs ?? [])].sort((a, b) => sizeOfRun(b) - sizeOfRun(a));
    const typed = () => runs().reduce((sum, run) => sum + digitsIn(run), 0);
    const ms = () => runs().reduce((sum, run) => sum + (run.ms ?? 0), 0);
    const name = () =>
        props.key === props.today
            ? "Today"
            : props.key === addDays(props.today, -1)
              ? "Yesterday"
              : `${weekdayName(props.key)} ${dateOf(props.key)}`;

    return (
        <div class={styles.day}>
            <header>
                <h3>{name()}</h3>
                <p>{sumOf(typed(), ms(), props.key === props.today)}</p>
            </header>
            <Show when={whyNot(day(), props.key, props.today, props.frozen)}>{(why) => <p>{why()}</p>}</Show>
            <Show when={runs().length > 0}>
                <ul
                    tabIndex={runs().length > FIT ? 0 : undefined}
                    data-long={runs().length > FIT || undefined}
                >
                    <For each={runs()}>
                        {(run) => (
                            <li>
                                <Dynamic component={MODE_ICONS[run.mode] ?? AgainIcon} />
                                <span>{MODE_NAMES[run.mode]}</span>
                                <b>
                                    <Show when={day()?.record === run.id}>
                                        <small>New best</small>
                                    </Show>
                                    {count(sizeOfRun(run))}
                                </b>
                            </li>
                        )}
                    </For>
                </ul>
            </Show>
        </div>
    );
}
