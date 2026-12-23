import type { DayKey } from "@spidrun/core";
import { For, Show } from "solid-js";

import { dateOf, daysOf, type MonthKey, monthName, WEEKDAYS, weekdayOf } from "../../lib/calendar";
import { FreezeArt } from "../../ui/rewardArt";
import styles from "./Month.module.scss";
import { MARK_WORDS, type MarkOf } from "./marks";

interface Band {
    row: number;
    from: number;
    to: number;
    full: boolean;
}

/** Days next to each other in a week that kept the streak share one bar. A full week fills its row, also over the end of a month. */
function bandsOf(days: readonly DayKey[], markOf: MarkOf): Band[] {
    const lead = weekdayOf(days[0] ?? "");
    const bands: Band[] = [];

    for (const [i, day] of days.entries()) {
        const mark = markOf(day);
        const row = Math.floor((lead + i) / 7) + 1;
        const column = ((lead + i) % 7) + 1;
        const last = bands.at(-1);

        if (mark !== "done" && mark !== "frozen" && mark !== "full") {
            continue;
        }

        if (last?.row === row && (last.full || last.to === column)) {
            last.to = last.full ? last.to : column + 1;
        } else {
            const full = mark === "full";
            bands.push({ row, full, from: full ? 1 : column, to: full ? 8 : column + 1 });
        }
    }

    return bands;
}

interface MonthProps {
    month: MonthKey;
    today: DayKey;
    picked: DayKey | null;
    markOf: MarkOf;
    isBest: (day: DayKey) => boolean;
    onPick: (day: DayKey) => void;
}

/** Every day of a month, from Monday to Sunday. */
export function Month(props: MonthProps) {
    const days = () => daysOf(props.month);
    const rows = () => Math.ceil((weekdayOf(`${props.month}-01`) + days().length) / 7);
    const label = (day: DayKey): string =>
        [`${dateOf(day)} ${monthName(day)}`, MARK_WORDS[props.markOf(day)], props.isBest(day) && "new best"]
            .filter(Boolean)
            .join(", ");

    return (
        <>
            <div class={styles.week} aria-hidden="true">
                <For each={WEEKDAYS}>{(name) => <span>{name[0]}</span>}</For>
            </div>
            <div
                class={styles.month}
                style={{ "--fifth": Number(rows() > 4), "--sixth": Number(rows() > 5) }}
            >
                <For each={bandsOf(days(), props.markOf)}>
                    {(band) => (
                        <i
                            data-full={band.full || undefined}
                            style={{ "grid-area": `${band.row} / ${band.from} / auto / ${band.to}` }}
                        />
                    )}
                </For>
                <For each={days()}>
                    {(day, i) => {
                        const at = () => weekdayOf(`${props.month}-01`) + i();

                        return (
                            <button
                                type="button"
                                data-mark={props.markOf(day)}
                                data-today={day === props.today || undefined}
                                disabled={day > props.today}
                                aria-pressed={props.picked === day}
                                aria-label={label(day)}
                                style={{ "grid-area": `${Math.floor(at() / 7) + 1} / ${(at() % 7) + 1}` }}
                                onClick={() => props.onPick(day)}
                            >
                                <Show when={props.markOf(day) === "frozen"}>
                                    <FreezeArt />
                                </Show>
                                <b>{dateOf(day)}</b>
                            </button>
                        );
                    }}
                </For>
            </div>
        </>
    );
}
